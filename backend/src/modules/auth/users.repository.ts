import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from '../../database/entities';
import { ProfileDto, RegisterDto } from './dto';

type NewUser = Pick<RegisterDto, 'fullName' | 'email' | 'role'> & { passwordHash: string };

export class EmailTakenError extends Error {}

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findForLogin(email: string): Promise<User | null>;
  abstract create(input: NewUser): Promise<User>;
  abstract list(page: number, limit: number): Promise<[User[], number]>;
  abstract updateProfile(id: string, input: ProfileDto): Promise<User | null>;
  abstract updateStatus(id: string, active: boolean): Promise<User | null>;
}

@Injectable()
export class PostgresUserRepository implements UserRepository {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  findById(id: string) {
    return this.users.findOneBy({ id });
  }
  findForLogin(email: string) {
    return this.users.createQueryBuilder('u').addSelect('u.passwordHash')
      .where('u.email = :email', { email }).getOne();
  }
  async create(input: NewUser) {
    try {
      return await this.users.save(this.users.create(input));
    } catch (error) {
      if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === '23505') {
        throw new EmailTakenError();
      }
      throw error;
    }
  }
  list(page: number, limit: number) {
    return this.users.findAndCount({
      order: { createdAt: 'DESC', id: 'ASC' }, skip: (page - 1) * limit, take: limit,
    });
  }
  async updateProfile(id: string, input: ProfileDto) {
    const result = await this.users.update({ id, isActive: true }, input);
    if (!result.affected) return null;
    const user = await this.findById(id);
    return user?.isActive ? user : null;
  }
  async updateStatus(id: string, active: boolean) {
    const result = await this.users.createQueryBuilder().update(User).set({ isActive: active })
      .where('id = :id AND role <> :admin', { id, admin: 'ADMIN' }).execute();
    return result.affected ? this.findById(id) : null;
  }
}
