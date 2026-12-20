import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { User } from '../../database/entities';
import { ListUsersDto, ProfileDto, RegisterDto } from './dto';

type NewUser = Pick<RegisterDto, 'fullName' | 'email' | 'role' | 'phone'> & { passwordHash: string };

export class EmailTakenError extends Error {}

export const UserRepository = Symbol('UserRepository');
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findForLogin(email: string): Promise<User | null>;
  create(input: NewUser): Promise<User>;
  list(filters: ListUsersDto): Promise<[User[], number]>;
  updateProfile(id: string, input: ProfileDto): Promise<User | null>;
  updateStatus(id: string, active: boolean): Promise<User | null>;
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
  list(filters: ListUsersDto) {
    const { page, limit } = filters;
    const query = this.users.createQueryBuilder('u');
    if (filters.search) {
      query.andWhere('(strpos(lower(u.fullName), lower(:term)) > 0 OR strpos(lower(u.email), lower(:term)) > 0)', { term: filters.search });
    }
    if (filters.role) query.andWhere('u.role = :role', { role: filters.role });
    if (filters.status) query.andWhere('u.isActive = :active', { active: filters.status === 'active' });
    const columns = { createdAt: 'u.createdAt', fullName: 'u.fullName', email: 'u.email' };
    return query.orderBy(columns[filters.sort], filters.direction)
      .addOrderBy('u.id', 'ASC').skip((page - 1) * limit).take(limit).getManyAndCount();
  }
  async updateProfile(id: string, input: ProfileDto) {
    const result = await this.users.update({ id, isActive: true }, input);
    if (!result.affected) return null;
    const user = await this.findById(id);
    return user?.isActive ? user : null;
  }
  async updateStatus(id: string, active: boolean) {
    const result = await this.users.createQueryBuilder().update(User)
      .set({
        isActive: active,
        tokenVersion: () => 'token_version + CASE WHEN is_active <> :active THEN 1 ELSE 0 END',
      })
      .setParameter('active', active)
      .where('id = :id AND role <> :admin', { id, admin: 'ADMIN' }).execute();
    return result.affected ? this.findById(id) : null;
  }
}
