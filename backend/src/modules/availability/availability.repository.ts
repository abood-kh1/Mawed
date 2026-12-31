import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, EntityNotFoundError, In } from 'typeorm';
import { BlockedDate, Booking, Hall } from '../../database/entities';
import { lockHall } from '../../database/lock-hall';

export const AvailabilityRepository = Symbol('AvailabilityRepository');
export interface AvailabilityRepository {
  hall(id: string): Promise<Hall | null>;
  blocked(hallId: string, dates: string[]): Promise<BlockedDate[]>;
  confirmed(hallId: string, dates: string[], manager?: EntityManager): Promise<string[]>;
  pending(hallId: string, dates: string[]): Promise<string[]>;
  withHall<T>(id: string, work: (manager: EntityManager, hall: Hall) => Promise<T>): Promise<T>;
}

@Injectable()
export class PostgresAvailabilityRepository implements AvailabilityRepository {
  constructor(private readonly db: DataSource) {}

  hall(id: string) {
    return this.db.manager.findOneBy(Hall, { id });
  }

  blocked(hallId: string, dates: string[]) {
    return this.db.manager.find(BlockedDate, {
      where: { hallId, blockedDate: In(dates) },
      order: { blockedDate: 'ASC' },
    });
  }

  async confirmed(hallId: string, dates: string[], manager = this.db.manager) {
    const rows = await manager.find(Booking, {
      where: { hallId, bookingDate: In(dates), status: 'CONFIRMED' },
      select: { bookingDate: true },
    });
    return rows.map((r) => r.bookingDate);
  }

  async pending(hallId: string, dates: string[]) {
    const rows = await this.db.manager.find(Booking, {
      where: { hallId, bookingDate: In(dates), status: 'PENDING' },
      select: { bookingDate: true },
    });
    return [...new Set(rows.map((r) => r.bookingDate))];
  }

  // Same lock as booking confirmation, so a confirmation and a block can never both win.
  withHall<T>(id: string, work: (manager: EntityManager, hall: Hall) => Promise<T>) {
    return this.db.transaction('READ COMMITTED', async (manager) => {
      const hall = await lockHall(manager, id).catch((error) => {
        if (error instanceof EntityNotFoundError) throw new NotFoundException('Hall not found');
        throw error;
      });
      return work(manager, hall);
    });
  }
}
