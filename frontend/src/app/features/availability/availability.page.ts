import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Preferences } from '../preferences/preferences';
import { AvailabilityCalendar } from './availability-calendar';
import { AvailabilityApi, OwnerMonth, shiftMonth, monthTitle } from './availability.service';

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
      <div class="month">
        <button class="action secondary" [disabled]="busy()" (click)="load(shift(-1))">
          {{ p.t('Previous') }}
        </button>
        <h2>{{ title(view.month) }}</h2>
        <button class="action secondary" [disabled]="busy()" (click)="load(shift(1))">
          {{ p.t('Next') }}
        </button>
      </div>
      <app-availability-calendar
        [view]="view"
        [selectable]="!busy()"
        [selected]="selected()"
        (toggle)="toggle($event)"
      />
      <section class="tools" [attr.aria-label]="p.t('Selected days')">
        <strong>{{ p.t('Selected days') }}: {{ selected().length }}</strong>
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
            [disabled]="busy() || !selected().length"
            (click)="selected.set([])"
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

  private status = (date: string) => this.data()?.days.find((d) => d.date === date)?.status;
  toClose = computed(() => this.selected().filter((d) => this.status(d) === 'AVAILABLE'));
  toReopen = computed(() => this.selected().filter((d) => this.status(d) === 'BLOCKED'));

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
  close() {
    const dates = this.toClose();
    const withRequests = dates.filter(
      (d) => this.data()?.days.find((x) => x.date === d)?.pendingRequests,
    ).length;
    const extra = withRequests ? ' ' + this.p.t('Some of them have pending requests.') : '';
    if (!confirm(this.p.t('Close') + ' ' + dates.length + ' ' + this.p.t('day(s)?') + extra))
      return;
    this.run(
      this.api.block(this.hallId, dates, this.reason.trim() || null),
      (r) => this.p.t('Closed days') + ': ' + r.blocked.length,
    );
  }
  reopen() {
    const dates = this.toReopen();
    if (!confirm(this.p.t('Reopen') + ' ' + dates.length + ' ' + this.p.t('day(s)?'))) return;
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
        this.notice.set(message(r));
        this.selected.set([]);
        this.reason = '';
        this.load(this.data()?.month);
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
