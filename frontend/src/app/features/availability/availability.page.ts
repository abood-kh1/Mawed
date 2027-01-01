import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Preferences } from '../preferences/preferences';
import { AvailabilityCalendar } from './availability-calendar';
import {
  AvailabilityApi,
  dateRange,
  OwnerMonth,
  shiftMonth,
  monthTitle,
} from './availability.service';

@Component({
  imports: [RouterLink, FormsModule, AvailabilityCalendar],
  styleUrl: './availability.css',
  template: `
    <nav>
      <a routerLink="/my-halls">{{ p.t('← My halls') }}</a>
    </nav>
    <h1>{{ p.t('Availability') }} · {{ data()?.hall?.name ?? '' }}</h1>
    <p>
      {{ p.t('Bookings are for a full day. Select days, then close or reopen them together.') }}
    </p>
    @if (data()?.hall?.isActive === false) {
      <p>{{ p.t('This hall is inactive, so customers cannot book it.') }}</p>
    }
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    }
    @if (notice()) {
      <p role="status">{{ notice() }}</p>
    }
    @if (data(); as view) {
      <div class="row mode">
        <button
          class="action"
          [class.secondary]="!rangeMode()"
          [disabled]="busy()"
          [attr.aria-expanded]="rangeMode()"
          (click)="changeMode()"
        >
          {{ p.t(rangeMode() ? 'Select individual days' : 'Select a date range') }}
        </button>
      </div>
      @if (rangeMode()) {
        <div class="dates">
          <label
            >{{ p.t('From')
            }}<input type="date" [min]="view.today" [(ngModel)]="from" [disabled]="busy()"
          /></label>
          <label
            >{{ p.t('To')
            }}<input type="date" [min]="from() || view.today" [(ngModel)]="to" [disabled]="busy()"
          /></label>
        </div>
        @if (from() && to() && !range().length) {
          <p role="alert">
            {{ p.t('Choose up to 62 consecutive days, starting today or later.') }}
          </p>
        } @else {
          <p>
            {{
              p.t('Both dates are included. A confirmed booking prevents closing the entire range.')
            }}
          </p>
        }
      }
      <div class="month">
        <button
          class="action secondary"
          [disabled]="busy() || view.month <= view.today.slice(0, 7)"
          (click)="load(shift(-1))"
        >
          {{ p.t('Previous') }}
        </button>
        <h2>{{ title(view.month) }}</h2>
        <button class="action secondary" [disabled]="busy()" (click)="load(shift(1))">
          {{ p.t('Next') }}
        </button>
      </div>
      <app-availability-calendar
        [view]="view"
        [selectable]="!busy() && !rangeMode()"
        [selected]="selection()"
        (toggle)="toggle($event)"
      />
      <section class="tools" [attr.aria-label]="p.t('Selected days')">
        <strong>{{ p.t('Selected days') }}: {{ selection().length }}</strong>
        <label
          >{{ p.t('Reason (optional)') }}
          <input [(ngModel)]="reason" maxlength="300" [disabled]="busy()" />
        </label>
        <div class="row">
          <button class="action" [disabled]="busy() || !toClose().length" (click)="close()">
            {{ p.t('Close selected days') }} ({{ toClose().length }})
          </button>
          <button
            class="action secondary"
            [disabled]="busy() || !toReopen().length"
            (click)="reopen()"
          >
            {{ p.t('Reopen selected days') }} ({{ toReopen().length }})
          </button>
          <button
            class="action secondary"
            [disabled]="busy() || (!selection().length && !from() && !to())"
            (click)="clear()"
          >
            {{ p.t('Clear selection') }}
          </button>
        </div>
      </section>
    } @else if (!error()) {
      <p role="status">{{ p.t('Loading…') }}</p>
    }
  `,
})
export class AvailabilityPage implements OnInit {
  p = inject(Preferences);
  private readonly api = inject(AvailabilityApi);
  private readonly hallId = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  data = signal<OwnerMonth | null>(null);
  selected = signal<string[]>([]);
  busy = signal(false);
  error = signal('');
  notice = signal('');
  reason = '';

  rangeMode = signal(false);
  from = signal('');
  to = signal('');
  range = computed(() => dateRange(this.from(), this.to(), this.data()?.today ?? ''));
  selection = computed(() => (this.rangeMode() ? this.range() : this.selected()));
  clear() {
    this.selected.set([]);
    this.reason = '';
    this.from.set('');
    this.to.set('');
    this.error.set('');
    this.notice.set('');
  }
  changeMode() {
    this.clear();
    this.rangeMode.update((value) => !value);
  }
  private status = (date: string) => this.data()?.days.find((d) => d.date === date)?.status;
  toClose = computed(() =>
    this.rangeMode() ? this.range() : this.selected().filter((d) => this.status(d) === 'AVAILABLE'),
  );
  toReopen = computed(() =>
    this.rangeMode() ? this.range() : this.selected().filter((d) => this.status(d) === 'BLOCKED'),
  );

  ngOnInit() {
    this.load();
  }
  title(month: string) {
    return monthTitle(month, this.p.language());
  }
  shift(by: number) {
    return shiftMonth(this.data()!.month, by);
  }
  load(month?: string) {
    this.busy.set(true);
    this.error.set('');
    this.api.mine(this.hallId, month).subscribe({
      next: (view) => {
        if (view.month !== this.data()?.month) this.selected.set([]);
        this.data.set(view);
        this.busy.set(false);
      },
      error: (e) => this.fail(e),
    });
  }
  toggle(date: string) {
    this.notice.set('');
    this.selected.update((list) =>
      list.includes(date) ? list.filter((d) => d !== date) : [...list, date].sort(),
    );
  }
  confirmDays(action: string, dates: string[], warning = '') {
    if (this.busy() || !dates.length) return false;
    const period = this.rangeMode() ? ' (' + this.from() + ' – ' + this.to() + ')' : '';
    return confirm(
      this.p.t(action) + ' ' + dates.length + ' ' + this.p.t('day(s)?') + period + warning,
    );
  }
  close() {
    const dates = this.toClose();
    const withRequests = dates.filter(
      (d) => this.data()?.days.find((x) => x.date === d)?.pendingRequests,
    ).length;
    const extra = this.rangeMode()
      ? ' ' + this.p.t('Pending requests will remain pending.')
      : withRequests
        ? ' ' + this.p.t('Some of them have pending requests.')
        : '';
    if (!this.confirmDays('Close', dates, extra)) return;
    this.run(
      this.api.block(this.hallId, dates, this.reason.trim() || null),
      (r) => this.p.t('Closed days') + ': ' + r.blocked.length,
    );
  }
  reopen() {
    const dates = this.toReopen();
    if (!this.confirmDays('Reopen', dates)) return;
    this.run(
      this.api.unblock(this.hallId, dates),
      (r) => this.p.t('Reopened days') + ': ' + r.unblocked.length,
    );
  }
  private run<T>(request: Observable<T>, message: (r: T) => string) {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    request.subscribe({
      next: (r) => {
        const month = this.from().slice(0, 7) || this.data()?.month;
        this.clear();
        this.notice.set(message(r));
        this.load(month);
      },
      error: (e) => this.fail(e),
    });
  }
  private fail(e: { status: number; error?: { message?: string | string[] } }) {
    this.busy.set(false);
    const message = e.error?.message;
    this.error.set(
      e.status === 401
        ? this.p.t('Session ended. Sign in again.')
        : e.status === 403
          ? this.p.t('You can only manage availability of your own halls.')
          : e.status === 404
            ? this.p.t('Hall unavailable.')
            : e.status === 409
              ? this.p.t('A confirmed booking exists on:') +
                ' ' +
                ((e.error as { dates?: string[] })?.dates ?? []).join(', ')
              : (e.status === 400 && (Array.isArray(message) ? message.join(' ') : message)) ||
                this.p.t('Could not complete the request. Please try again.'),
    );
  }
}
