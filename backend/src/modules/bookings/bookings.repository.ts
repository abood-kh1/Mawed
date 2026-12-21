import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, EntityNotFoundError } from 'typeorm';
import { Booking, BookingService, Hall, User } from '../../database/entities';
import { lockHall } from '../../database/lock-hall';
import { BookingQuery } from './dto';

@Injectable()
export class BookingsRepository {
  constructor(private readonly db: DataSource) {}
  private visible(user: User) {
    const q = this.db
      .createQueryBuilder(Booking, 'b')
      .innerJoin('b.hall', 'hall')
      .innerJoin('b.customer', 'customer')
      .addSelect(['hall.name', 'customer.fullName']);
    if (user.role === 'OWNER') q.where('hall.ownerId = :id', { id: user.id });
    if (user.role === 'CUSTOMER') q.where('b.customerId = :id', { id: user.id });
    return q;
  }
  list(user: User, { search, status, sort, direction, page, limit }: BookingQuery) {
    const q = this.visible(user);
    if (search)
      q.andWhere(
        '(strpos(lower(hall.name),lower(:search)) > 0 OR strpos(lower(customer.fullName),lower(:search)) > 0)',
        { search },
      );
    if (status) q.andWhere('b.status = :status', { status });
    return q
      .orderBy('b.' + sort, direction)
      .addOrderBy('b.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
  }
  async detail(user: User, id: string) {
    const booking = await this.visible(user)
      .andWhere('b.id = :bookingId', { bookingId: id })
      .getOne();
    if (!booking) throw new NotFoundException('Booking not found');
    const services = await this.db.manager.findBy(BookingService, { bookingId: id });
    return { ...booking, services };
  }
  async hallId(id: string) {
    const row = await this.db.manager.findOne(Booking, { where: { id }, select: { hallId: true } });
    if (!row) throw new NotFoundException('Booking not found');
    return row.hallId;
  }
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
