import { BadRequestException, Injectable } from '@nestjs/common';
import { ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsDateString, IsOptional, Matches } from 'class-validator';
import { DataSource } from 'typeorm';
import { Booking, Hall, User } from '../../database/entities';
import { BookingsRepository } from '../bookings/bookings.repository';
import { BookingQuery } from '../bookings/dto';

export class ReportQuery extends PickType(BookingQuery, ['status']) {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  to?: string;
}
function csvCell(value: string) {
  // Keep spreadsheet programs from interpreting user names as formulas.
  if (/^\s*[=+@-]/.test(value)) value = "'" + value;
  return '"' + value.replaceAll('"', '""') + '"';
}
@Injectable()
export class DashboardService {
  constructor(
    private readonly db: DataSource,
    private readonly bookings: BookingsRepository,
  ) {}
  async summary(user: User) {
    const groups = await this.bookings
      .visible(user)
      .select('b.status', 'status')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('b.status')
      .getRawMany<{ status: Booking['status']; count: number }>();
    const counts = { PENDING: 0, CONFIRMED: 0, CANCELLED: 0, REJECTED: 0 };
    for (const group of groups) counts[group.status] = group.count;
    const totalBookings = Object.values(counts).reduce((a, b) => a + b, 0);
    const recent = await this.bookings
      .visible(user)
      .orderBy('b.createdAt', 'DESC')
      .addOrderBy('b.id', 'ASC')
      .limit(5)
      .getMany();
    const common = { totalBookings, counts, recent };
    if (user.role === 'CUSTOMER') return common;
    const db = this.db.manager;
    if (user.role === 'OWNER') {
      const ownerId = user.id;
      return {
        ...common,
        totalHalls: await db.countBy(Hall, { ownerId }),
        activeHalls: await db.countBy(Hall, { ownerId, isActive: true }),
      };
    }
    return {
      ...common,
      totalHalls: await db.count(Hall),
      totalUsers: await db.count(User),
      owners: await db.countBy(User, { role: 'OWNER' }),
      customers: await db.countBy(User, { role: 'CUSTOMER' }),
    };
  }
  report(user: User, { from, to, status }: ReportQuery) {
    if (from && to && from > to)
      throw new BadRequestException('Start date must precede or match end date');
    const query = this.bookings.visible(user);
    if (from) query.andWhere('b.bookingDate >= :from', { from });
    if (to) query.andWhere('b.bookingDate <= :to', { to });
    if (status) query.andWhere('b.status = :status', { status });
    return query.orderBy('b.bookingDate', 'DESC').addOrderBy('b.id', 'ASC').getMany();
  }
  csv(rows: Booking[]) {
    const lines = rows.map((b) =>
      [
        b.bookingDate,
        b.hall.name,
        b.customer.fullName,
        String(b.guestCount),
        b.status,
        b.totalPrice,
      ]
        .map(csvCell)
        .join(','),
    );
    return ['Date,Hall,Customer,Guests,Status,Total ILS', ...lines].join('\r\n') + '\r\n';
  }
}
