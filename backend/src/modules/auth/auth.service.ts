import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '../../database/entities';
import { ListUsersDto, LoginDto, ProfileDto, RegisterDto, SessionDto, UserDto, UsersPageDto } from './dto';
import { PasswordService } from './passwords';
import { EmailTakenError, UserRepository } from './users.repository';

export const TOKEN_TTL_SECONDS = 30 * 60;
export const TOKEN_ISSUER = 'mawed-api';
export const TOKEN_AUDIENCE = 'mawed-web';

export function userView(user: User): UserDto {
  const { id, fullName, email, phone, role, isActive, createdAt, updatedAt } = user;
  return { id, fullName, email, phone, role, isActive, createdAt, updatedAt };
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(UserRepository) private readonly users: UserRepository,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
  ) {}

  async register(input: RegisterDto) {
    const { fullName, email, password, role } = input;
    if (role !== 'CUSTOMER' && role !== 'OWNER') throw new ForbiddenException();
    const passwordHash = await this.passwords.hash(password);
    try {
      const user = await this.users.create({ fullName, email, role, phone: input.phone, passwordHash });
      return userView(user);
    } catch (err) {
      if (err instanceof EmailTakenError) {
        throw new ConflictException('An account already uses that email');
      }
      throw err;
    }
  }

  async login({ email, password }: LoginDto): Promise<SessionDto> {
    const user = await this.users.findForLogin(email);
    const valid = await this.passwords.verify(password, user?.passwordHash);
    if (!valid || !user?.isActive) throw new UnauthorizedException('Invalid email or password');
    return this.issueSession(user);
  }

  async issueSession(user: User): Promise<SessionDto> {
    if (!user.isActive) throw new UnauthorizedException();
    const accessToken = await this.jwt.signAsync({ version: user.tokenVersion }, { subject: user.id });
    return { accessToken, tokenType: 'Bearer', expiresIn: TOKEN_TTL_SECONDS, user: userView(user) };
  }

  async profile(id: string, patch: ProfileDto) {
    if (patch.fullName === undefined && patch.phone === undefined) {
      throw new BadRequestException('Submit at least one profile field');
    }
    const changes: ProfileDto = {};
    if (patch.fullName !== undefined) changes.fullName = patch.fullName;
    if (patch.phone !== undefined) changes.phone = patch.phone;
    const user = await this.users.updateProfile(id, changes);
    if (!user) throw new UnauthorizedException();
    return userView(user);
  }

  async list(filters: ListUsersDto): Promise<UsersPageDto> {
    const { page, limit } = filters;
    const [rows, total] = await this.users.list(filters);
    return { items: rows.map(userView), page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async detail(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return userView(user);
  }

  async status(id: string, active: boolean) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    if (user.role === 'ADMIN') throw new ForbiddenException('Admin status cannot be changed here');
    const updated = await this.users.updateStatus(id, active);
    if (!updated) throw new ConflictException('Account changed; try again');
    return userView(updated);
  }
}
