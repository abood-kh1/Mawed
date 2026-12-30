import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, EntityNotFoundError, Repository } from 'typeorm';
import { Hall, HallService } from '../../database/entities';
import { lockHall } from '../../database/lock-hall';
import { CreateHallServiceDto, EditHallServiceDto } from './dto';

export const HallServiceRepository = Symbol('HallServiceRepository');
export interface HallServiceRepository {
  findHall(id: string): Promise<Hall | null>;
  list(hallId: string, activeOnly: boolean): Promise<HallService[]>;
  create(ownerId: string, hallId: string, input: CreateHallServiceDto): Promise<HallService>;
  edit(ownerId: string, id: string, changes: EditHallServiceDto): Promise<HallService>;
}

@Injectable()
export class PostgresHallServiceRepository implements HallServiceRepository {
  constructor(@InjectRepository(HallService) private readonly services: Repository<HallService>) {}

  findHall(id: string) {
    return this.services.manager.findOneBy(Hall, { id });
  }

  list(hallId: string, activeOnly: boolean) {
    return this.services.find({
      where: activeOnly ? { hallId, isActive: true } : { hallId },
      order: { name: 'ASC', id: 'ASC' },
    });
  }

  create(ownerId: string, hallId: string, input: CreateHallServiceDto) {
    return this.services.manager.transaction(async (manager) => {
      await this.lockOwned(manager, ownerId, hallId);
      const { id } = await manager.save(HallService, { ...input, hallId });
      return manager.findOneByOrFail(HallService, { id });
    });
  }

  edit(ownerId: string, id: string, changes: EditHallServiceDto) {
    return this.services.manager.transaction(async (manager) => {
      const service = await manager.findOneBy(HallService, { id });
      if (!service) throw new NotFoundException('Service not found');
      await this.lockOwned(manager, ownerId, service.hallId);
      await manager.update(HallService, id, changes);
      return manager.findOneByOrFail(HallService, { id });
    });
  }

  // Ownership is checked under the shared hall lock so future booking writers see stable prices.
  private async lockOwned(manager: EntityManager, ownerId: string, hallId: string) {
    const hall = await lockHall(manager, hallId).catch((error) => {
      if (error instanceof EntityNotFoundError) throw new NotFoundException('Hall not found');
      throw error;
    });
    if (hall.ownerId !== ownerId)
      throw new ForbiddenException('You can only manage services of your own halls');
  }
}
