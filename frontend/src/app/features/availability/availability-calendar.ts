import { Component, computed, inject, input, output } from '@angular/core';
import { Preferences } from '../preferences/preferences';
import { CalendarDay, monthTitle, MonthView } from './availability.service';

// Reusable month grid. Read-only for customers, selectable for owners.
@Component({
  selector: 'app-availability-calendar',
  styleUrl: './availability.css',
  template: `
    <div class="grid" role="grid" [attr.aria-label]="title()">
      @for (w of weekdays(); track $index) {
        <span class="weekday" role="columnheader">{{ w }}</span>
      }
      @for (blank of leading(); track $index) {
        <span></span>
      }
      @for (d of view().days; track d.date) {
        <button
          type="button"
          role="gridcell"
          [class]="'day ' + d.status.toLowerCase()"
          [class.selected]="selected().includes(d.date)"
          [class.today]="d.date === view().today"
          [disabled]="!selectable() || !canSelect(d)"
          [attr.aria-pressed]="selectable() ? selected().includes(d.date) : null"
          [attr.aria-label]="d.date + ' · ' + p.t(label(d))"
          [title]="d.reason || p.t(label(d))"
          (click)="toggle.emit(d.date)"
        >
          {{ +d.date.slice(8) }}
          @if (d.pendingRequests) {
            <i aria-hidden="true">•</i>
          }
        </button>
      }
    </div>
    <ul class="legend">
      <li><span class="day available"></span>{{ p.t('Available') }}</li>
      <li><span class="day blocked"></span>{{ p.t('Closed') }}</li>
      <li><span class="day booked"></span>{{ p.t('Booked') }}</li>
      <li><span class="day past"></span>{{ p.t('Past') }}</li>
      @if (selectable()) {
        <li><span class="day selected"></span>{{ p.t('Selected') }}</li>
        <li><i aria-hidden="true">•</i> {{ p.t('Pending requests') }}</li>
      }
    </ul>
  `,
})
export class AvailabilityCalendar {
  p = inject(Preferences);
  view = input.required<MonthView>();
  selectable = input(false);
  selected = input<string[]>([]);
  toggle = output<string>();

  title = computed(() => monthTitle(this.view().month, this.p.language()));
  weekdays = computed(() => {
    const f = new Intl.DateTimeFormat(this.p.language() === 'ar' ? 'ar' : 'en', {
      weekday: 'short',
      timeZone: 'UTC',
    });
    // 2023-01-01 was a Sunday.
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2023, 0, 1 + i))));
  });
  leading = computed(() => {
    const first = this.view().days[0]?.date;
    return first ? Array(new Date(first + 'T00:00:00Z').getUTCDay()).fill(0) : [];
  });

  canSelect(d: CalendarDay) {
    return d.status === 'AVAILABLE' || d.status === 'BLOCKED';
  }
  label(d: CalendarDay) {
    return { AVAILABLE: 'Available', BLOCKED: 'Closed', BOOKED: 'Booked', PAST: 'Past' }[d.status];
  }
}
