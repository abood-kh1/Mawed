import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityNotFoundError, Repository } from 'typeorm';
import { Hall } from '../../database/entities';
import { lockHall } from '../../database/lock-hall';
import { CreateHallDto, EditHallDto, HallQuery } from './dto';

export const HallRepository = Symbol('HallRepository');
export interface HallRepository {
  list(filters: HallQuery, ownerId?: string): Promise<[Hall[], number]>;
  active(id: string): Promise<Hall | null>;
  create(ownerId: string, input: CreateHallDto): Promise<Hall>;
  edit(ownerId: string, id: string, changes: EditHallDto): Promise<Hall>;
}

@Injectable()
export class PostgresHallRepository implements HallRepository {
  constructor(@InjectRepository(Hall) private readonly halls: Repository<Hall>) {}

  list(filters: HallQuery, ownerId?: string) {
    const q = this.halls.createQueryBuilder('h');
    if (ownerId) q.where('h.ownerId = :ownerId', { ownerId });
    else q.where('h.isActive = true');
    const { search, city, minCapacity, minPrice, maxPrice, sort, direction, page, limit } = filters;
    if (search) q.andWhere('strpos(lower(h.name),lower(:search)) > 0', { search });
    if (city) q.andWhere('lower(h.city) = lower(:city)', { city });
    if (minCapacity) q.andWhere('h.capacity >= :minCapacity', { minCapacity });
    if (minPrice) q.andWhere('h.dailyPrice >= :minPrice', { minPrice });
    if (maxPrice) q.andWhere('h.dailyPrice <= :maxPrice', { maxPrice });
    return q
      .orderBy(sort === 'capacity' ? 'h.capacity' : 'h.dailyPrice', direction)
      .addOrderBy('h.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
  }

  active(id: string) {
    return this.halls.findOneBy({ id, isActive: true });
  }

  async create(ownerId: string, input: CreateHallDto) {
    const hall = await this.halls.save({ ...input, ownerId });
    return this.halls.findOneByOrFail({ id: hall.id });
  }

  async edit(ownerId: string, id: string, changes: EditHallDto) {
    return this.halls.manager.transaction(async (manager) => {
      const hall = await lockHall(manager, id).catch((error) => {
        if (error instanceof EntityNotFoundError) throw new NotFoundException('Hall not found');
        throw error;
      });
      if (hall.ownerId !== ownerId)
        throw new ForbiddenException('You can only manage your own halls');
      await manager.update(Hall, id, changes);
      return manager.findOneByOrFail(Hall, { id });
    });
  }
}
