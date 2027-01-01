import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export type DayStatus = 'AVAILABLE' | 'BLOCKED' | 'BOOKED' | 'PAST';
export interface CalendarDay {
  date: string;
  status: DayStatus;
  reason?: string | null;
  pendingRequests?: boolean;
}
export interface MonthView {
  month: string;
  today: string;
  days: CalendarDay[];
}
export interface OwnerMonth extends MonthView {
  hall: { id: string; name: string; isActive: boolean };
}

export function monthTitle(month: string, language: string) {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat(language === 'ar' ? 'ar' : 'en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
}

// Date inputs use ISO dates. Step in UTC so daylight saving never skips a day.
export function dateRange(from: string, to: string, today: string): string[] {
  if (!from || !to || from < today || to < from) return [];
  const start = Date.parse(from);
  const end = Date.parse(to);
  const day = 86400000;
  if (!Number.isFinite(start) || !Number.isFinite(end) || end - start >= 62 * day) return [];
  if (
    new Date(start).toISOString().slice(0, 10) !== from ||
    new Date(end).toISOString().slice(0, 10) !== to
  )
    return [];
  const dates = [];
  for (let t = start; t <= end; t += day) dates.push(new Date(t).toISOString().slice(0, 10));
  return dates;
}

@Injectable({ providedIn: 'root' })
export class AvailabilityApi {
  private readonly http = inject(HttpClient);
  private url(hallId: string) {
    return environment.apiBaseUrl + '/halls/' + encodeURIComponent(hallId) + '/availability';
  }
  month(hallId: string, month?: string) {
    return this.http.get<MonthView>(this.url(hallId), { params: month ? { month } : {} });
  }
  mine(hallId: string, month?: string) {
    return this.http.get<OwnerMonth>(this.url(hallId) + '/mine', {
      params: month ? { month } : {},
    });
  }
  block(hallId: string, dates: string[], reason: string | null) {
    return this.http.post<{ blocked: string[]; alreadyBlocked: string[] }>(
      this.url(hallId) + '/block',
      reason ? { dates, reason } : { dates },
    );
  }
  unblock(hallId: string, dates: string[]) {
    return this.http.post<{ unblocked: string[]; notBlocked: string[] }>(
      this.url(hallId) + '/unblock',
      { dates },
    );
  }
}
