import { IntegrationsService } from '../integrations/integrations.service';
import { Logger } from '@nestjs/common';
import { PreferencesService } from '../preferences/preferences.service';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  BlockedDate,
  Booking,
  BookingService,
  Hall,
  HallService,
  User,
} from '../../database/entities';
import { BookingsRepository } from './bookings.repository';
import { BookingInput, BookingQuery } from './dto';

// PostgreSQL returns NUMERIC(14,2) amounts with exactly two decimal places.
function cents(price: string) {
  return BigInt(price.replace('.', ''));
}
function amount(value: bigint) {
  if (value > 99999999999999n) throw new BadRequestException('Total exceeds the price limit');
  return value / 100n + '.' + (value % 100n).toString().padStart(2, '0');
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly bookings: BookingsRepository,
    private readonly preferences: PreferencesService,
    private readonly integrations: IntegrationsService,
  ) {}
  async list(user: User, query: BookingQuery) {
    const [items, total] = await this.bookings.list(user, query);
    const { page, limit } = query;
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
  detail(user: User, id: string) {
    return this.bookings.detail(user, id);
  }

  private async checkDay(manager: EntityManager, hall: Hall, bookingDate: string, guests: number) {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Gaza' }).format(new Date());
    if (bookingDate < today) throw new BadRequestException('Choose today or a future date');
    if (!hall.isActive) throw new ConflictException('This hall is inactive');
    if (guests > hall.capacity) throw new BadRequestException('Guest count exceeds hall capacity');
    const hallId = hall.id;
    if (
      (await manager.existsBy(BlockedDate, { hallId, blockedDate: bookingDate })) ||
      (await manager.existsBy(Booking, { hallId, bookingDate, status: 'CONFIRMED' }))
    )
      throw new ConflictException('This day is unavailable. Choose another date.');
  }

  private async price(manager: EntityManager, hall: Hall, input: BookingInput) {
    await this.checkDay(manager, hall, input.bookingDate, input.guestCount);
    const options = await manager.find(HallService, {
      where: { hallId: hall.id, isActive: true },
      select: { id: true, name: true, price: true, pricingType: true },
      order: { name: 'ASC' },
    });
    const selected = options.filter((s) => input.serviceIds.includes(s.id));
    if (selected.length !== input.serviceIds.length)
      throw new BadRequestException('Invalid or inactive service for this hall');
    let sum = 0n;
    const services = selected.map((s) => {
      const quantity = s.pricingType === 'FIXED' ? 1 : input.guestCount;
      const subtotal = cents(s.price) * BigInt(quantity);
      sum += subtotal;
      return {
        hallServiceId: s.id,
        serviceName: s.name,
        pricingType: s.pricingType,
        unitPrice: s.price,
        quantity,
        subtotal: amount(subtotal),
      };
    });
    return {
      options,
      services,
      hallPrice: hall.dailyPrice,
      servicesTotal: amount(sum),
      totalPrice: amount(cents(hall.dailyPrice) + sum),
    };
  }
  quote(input: BookingInput) {
    return this.bookings.withHall(input.hallId, (manager, hall) =>
      this.price(manager, hall, input),
    );
  }
  create(customerId: string, input: BookingInput) {
    return this.bookings.withHall(input.hallId, async (manager, hall) => {
      const { services, hallPrice, servicesTotal, totalPrice } = await this.price(
        manager,
        hall,
        input,
      );
      const booking = manager.create(Booking, {
        customerId,
        hallId: hall.id,
        bookingDate: input.bookingDate,
        guestCount: input.guestCount,
        status: 'PENDING',
        hallPrice,
        servicesTotal,
        totalPrice,
      });
      await manager.save(booking);
      if (services.length)
        await manager.insert(
          BookingService,
          services.map((line) => ({ ...line, bookingId: booking.id })),
        );
      return { ...booking, services };
    });
  }
  async change(user: User, id: string, status: 'CONFIRMED' | 'REJECTED' | 'CANCELLED') {
    const hallId = await this.bookings.hallId(id);
    const result = await this.bookings.withHall(hallId, async (manager, hall) => {
      const booking = await manager.findOneBy(Booking, { id, hallId });
      if (!booking) throw new NotFoundException('Booking not found');
      const allowed =
        status === 'CANCELLED'
          ? user.role === 'CUSTOMER' && booking.customerId === user.id
          : user.role === 'OWNER' && hall.ownerId === user.id;
      if (!allowed) throw new ForbiddenException();
      if (booking.status !== 'PENDING')
        throw new ConflictException('Only pending requests can be changed');
      if (status === 'CONFIRMED')
        await this.checkDay(manager, hall, booking.bookingDate, booking.guestCount);
      booking.status = status;
      await manager.save(booking);
      const rivals: Booking[] = [];
      if (status === 'CONFIRMED') {
        const where = { hallId, bookingDate: booking.bookingDate, status: 'PENDING' as const };
        rivals.push(...(await manager.findBy(Booking, where)));
        await manager.update(Booking, where, { status: 'REJECTED' });
        for (const rival of rivals) rival.status = 'REJECTED';
      }
      return { booking, rivals, hallName: hall.name };
    });
    // PostgreSQL has committed. MongoDB failures must not change that outcome.
    if (status !== 'CANCELLED') {
      try {
        await this.preferences.notify([result.booking, ...result.rivals], result.hallName);
      } catch {
        Logger.warn('Could not store booking notifications', 'BookingsService');
      }
      await Promise.all(
        [result.booking, ...result.rivals].map((row) =>
          this.integrations.sendDecision(row, result.hallName),
        ),
      );
    }
    return result.booking;
  }
}
