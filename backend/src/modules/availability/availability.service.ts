import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { In } from 'typeorm';
import { BlockedDate, Hall, User } from '../../database/entities';
import { AvailabilityRepository } from './availability.repository';
import { isCalendarDate, monthDays, today } from './dates';

export type DayStatus = 'AVAILABLE' | 'BLOCKED' | 'BOOKED' | 'PAST';
export interface Day {
  date: string;
  status: DayStatus;
  reason?: string | null;
  pendingRequests?: boolean;
}

@Injectable()
export class AvailabilityService {
  constructor(@Inject(AvailabilityRepository) private readonly repo: AvailabilityRepository) {}

  async publicMonth(hallId: string, month?: string) {
    const hall = await this.repo.hall(hallId);
    if (!hall?.isActive) throw new NotFoundException('Hall not found');
    return this.month(hall, month, false);
  }

  async ownerMonth(user: User, hallId: string, month?: string) {
    const hall = await this.repo.hall(hallId);
    if (!hall) throw new NotFoundException('Hall not found');
    this.own(user, hall);
    return {
      hall: { id: hall.id, name: hall.name, isActive: hall.isActive },
      ...(await this.month(hall, month, true)),
    };
  }

  block(user: User, hallId: string, dates: string[], reason?: string | null) {
    const sorted = this.validate(dates);
    return this.repo.withHall(hallId, async (manager, hall) => {
      this.own(user, hall);
      const booked = await this.repo.confirmed(hall.id, sorted, manager);
      if (booked.length)
        throw new ConflictException({
          message: 'These days have a confirmed booking and cannot be closed: ' + booked.join(', '),
          dates: booked,
        });
      const existing = await manager.find(BlockedDate, {
        where: { hallId: hall.id, blockedDate: In(sorted) },
        select: { blockedDate: true },
      });
      const already = existing.map((b) => b.blockedDate);
      const blocked = sorted.filter((d) => !already.includes(d));
      if (blocked.length)
        await manager.insert(
          BlockedDate,
          blocked.map((blockedDate) => ({ hallId: hall.id, blockedDate, reason: reason || null })),
        );
      return { blocked, alreadyBlocked: already };
    });
  }

  unblock(user: User, hallId: string, dates: string[]) {
    const sorted = this.validate(dates);
    return this.repo.withHall(hallId, async (manager, hall) => {
      this.own(user, hall);
      const existing = await manager.find(BlockedDate, {
        where: { hallId: hall.id, blockedDate: In(sorted) },
        select: { id: true, blockedDate: true },
      });
      if (existing.length)
        await manager.delete(
          BlockedDate,
          existing.map((b) => b.id),
        );
      const unblocked = existing.map((b) => b.blockedDate).sort();
      return { unblocked, notBlocked: sorted.filter((d) => !unblocked.includes(d)) };
    });
  }

  private async month(hall: Hall, month: string | undefined, owner: boolean) {
    const now = today();
    const target = month ?? now.slice(0, 7);
    const dates = monthDays(target);
    const [blocked, booked, pending] = await Promise.all([
      this.repo.blocked(hall.id, dates),
      this.repo.confirmed(hall.id, dates),
      owner ? this.repo.pending(hall.id, dates) : Promise.resolve([] as string[]),
    ]);
    const days: Day[] = dates.map((date) => {
      const block = blocked.find((b) => b.blockedDate === date);
      const status: DayStatus = booked.includes(date)
        ? 'BOOKED'
        : date < now
          ? 'PAST'
          : block
            ? 'BLOCKED'
            : 'AVAILABLE';
      const day: Day = { date, status };
      if (owner) {
        if (block) day.reason = block.reason;
        if (pending.includes(date)) day.pendingRequests = true;
      }
      return day;
    });
    return { month: target, today: now, days };
  }

  private own(user: User, hall: Hall) {
    if (hall.ownerId !== user.id)
      throw new ForbiddenException('You can only manage availability of your own halls');
  }

  private validate(dates: string[]) {
    const now = today();
    for (const d of dates) {
      if (!isCalendarDate(d)) throw new BadRequestException('Invalid date ' + d);
      if (d < now) throw new BadRequestException('Past days cannot be changed: ' + d);
    }
    return [...dates].sort();
  }
}
