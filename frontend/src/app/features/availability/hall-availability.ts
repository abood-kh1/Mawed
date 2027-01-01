import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { Preferences } from '../preferences/preferences';
import { AvailabilityCalendar } from './availability-calendar';
import { AvailabilityApi, MonthView, shiftMonth, monthTitle } from './availability.service';

@Component({
  selector: 'app-hall-availability',
  imports: [AvailabilityCalendar],
  styleUrl: './availability.css',
  template: `
    <section aria-labelledby="availability-title">
      <h2 id="availability-title">{{ p.t('Availability') }}</h2>
      @if (view(); as v) {
        <div class="month">
          <button
            class="action secondary"
            [disabled]="busy() || v.month <= v.today.slice(0, 7)"
            (click)="load(shift(-1))"
          >
            {{ p.t('Previous') }}
          </button>
          <strong>{{ title(v.month) }}</strong>
          <button class="action secondary" [disabled]="busy()" (click)="load(shift(1))">
            {{ p.t('Next') }}
          </button>
        </div>
        @if (customer()) {
          <p>{{ p.t('Select an available day to fill in the booking date.') }}</p>
        }
        <app-availability-calendar
          [view]="v"
          [owner]="false"
          [selectable]="customer() && !busy() && !locked()"
          [selected]="date() ? [date()] : []"
          (toggle)="pick.emit($event)"
        />
      }
      @if (failed()) {
        <p role="alert">{{ p.t('Could not load availability.') }}</p>
        <button class="action secondary" (click)="load(retryMonth)">{{ p.t('Try again') }}</button>
      } @else if (busy()) {
        <p role="status">{{ p.t('Loading…') }}</p>
      }
    </section>
  `,
})
export class HallAvailability implements OnInit {
  p = inject(Preferences);
  private readonly api = inject(AvailabilityApi);
  hallId = input.required<string>();
  customer = input(false);
  locked = input(false);
  date = input('');
  pick = output<string>();
  retryMonth?: string;
  view = signal<MonthView | null>(null);
  busy = signal(false);
  failed = signal(false);
  ngOnInit() {
    this.load();
  }
  title(month: string) {
    return monthTitle(month, this.p.language());
  }
  shift(by: number) {
    return shiftMonth(this.view()!.month, by);
  }
  load(month?: string) {
    this.busy.set(true);
    this.retryMonth = month;
    this.failed.set(false);
    this.api.month(this.hallId(), month).subscribe({
      next: (v) => {
        this.view.set(v);
        this.busy.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.busy.set(false);
      },
    });
  }
}
