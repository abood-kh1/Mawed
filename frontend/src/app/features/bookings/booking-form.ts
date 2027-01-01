import { toSignal } from '@angular/core/rxjs-interop';
import { MonthView } from '../availability/availability.service';
import { Preferences } from '../preferences/preferences';
import { Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Hall } from '../halls/halls.service';
import { BookingsService, Quote, bookingError } from './bookings.service';

@Component({
  selector: 'app-booking-form',
  imports: [ReactiveFormsModule, RouterLink],
  styleUrl: '../halls/halls.css',
  styles: [
    ':host {width:100%} .option {display:flex;align-items:center;padding:.5rem 0} input[type=checkbox]{width:1.2rem;height:1.2rem;flex:none;accent-color:var(--ink)}',
  ],
  template: ` <section class="detail">
    <header>
      <h2>{{ p.t('Request a full day') }}</h2>
      <a routerLink="/bookings">{{ p.t('My bookings') }}</a>
    </header>
    <p>{{ p.t('Check the date and price first, then choose any extras.') }}</p>
    <form [formGroup]="form" (ngSubmit)="check()">
      <label
        >{{ p.t('Event date')
        }}<input
          type="date"
          formControlName="bookingDate"
          required
          [min]="today"
          [readOnly]="busy()"
      /></label>
      <label
        >{{ p.t('Guests')
        }}<input
          type="number"
          formControlName="guestCount"
          required
          min="1"
          [max]="hall().capacity"
          [readOnly]="busy()"
      /></label>
      @if (options().length) {
        <div class="wide">
          <strong>{{ p.t('Optional services') }}</strong>
          @for (option of options(); track option.id) {
            <label class="option"
              ><input
                type="checkbox"
                [checked]="selected.includes(option.id)"
                [disabled]="busy()"
                (change)="toggle(option.id)"
              />{{ option.name }} · {{ option.price }} {{ p.t('ILS') }}
              {{ p.t(option.pricingType === 'FIXED' ? 'flat fee' : 'per guest') }}</label
            >
          }
        </div>
      }
      @if (quote(); as q) {
        <div class="wide" role="status">
          {{ p.t('Hall') }} · {{ q.hallPrice }} {{ p.t('ILS') }}
          @for (line of q.services; track $index) {
            <p>
              {{ line.serviceName }} × {{ line.quantity }} · {{ line.subtotal }} {{ p.t('ILS') }}
            </p>
          }
          <hr />
          <h2>{{ p.t('Total') }} {{ q.totalPrice }} {{ p.t('ILS') }}</h2>
          <p>
            {{
              p.t(
                'The owner will review your request. The day is reserved only after confirmation.'
              )
            }}
          </p>
        </div>
        <button class="action wide" type="button" [disabled]="busy()" (click)="submit()">
          {{ p.t('Submit request') }}
        </button>
      } @else {
        <button class="action wide" [disabled]="busy()">
          {{ p.t('Check price and availability') }}
        </button>
      }
      @if (error()) {
        <p class="wide" role="alert">{{ p.t(error()) }}</p>
      }
    </form>
  </section>`,
})
export class BookingForm {
  p = inject(Preferences);
  hall = input.required<Hall>();
  private api = inject(BookingsService);
  private router = inject(Router);
  today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Gaza' }).format(new Date());
  form = inject(FormBuilder).nonNullable.group({
    bookingDate: ['', Validators.required],
    guestCount: [1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
  });
  calendar = input<MonthView | null>(null);
  date = toSignal(this.form.controls.bookingDate.valueChanges, { initialValue: '' });
  chooseDay(date: string) {
    if (!this.busy()) this.form.controls.bookingDate.setValue(date);
  }
  busy = signal(false);
  error = signal('');
  quote = signal<Quote | null>(null);
  options = signal<Quote['options']>([]);
  selected: string[] = [];
  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.quote.set(null);
      this.error.set('');
    });
  }
  toggle(id: string) {
    this.selected = this.selected.includes(id)
      ? this.selected.filter((item) => item !== id)
      : [...this.selected, id];
    this.check();
  }
  private data() {
    return { ...this.form.getRawValue(), hallId: this.hall().id, serviceIds: this.selected };
  }
  check() {
    if (this.busy()) return;
    this.quote.set(null);
    const input = this.data();
    if (this.form.invalid || input.bookingDate < this.today) {
      this.error.set(
        this.p
          .t('Choose today or later and enter 1 to {max} guests (whole numbers only).')
          .replace('{max}', String(this.hall().capacity)),
      );
      return;
    }
    const day = this.calendar()?.days.find((d) => d.date === input.bookingDate);
    if (day && day.status !== 'AVAILABLE') {
      this.error.set('This day is unavailable. Choose another date.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.api
      .quote(input)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (q) => {
          this.options.set(q.options);
          this.quote.set(q);
        },
        error: (e) => {
          this.error.set(bookingError(e));
          this.selected = [];
          this.options.set([]);
        },
      });
  }
  submit() {
    if (!this.quote() || this.busy()) return;
    this.busy.set(true);
    this.api.create(this.data()).subscribe({
      next: () => this.router.navigateByUrl('/bookings'),
      error: (e) => {
        this.quote.set(null);
        this.error.set(bookingError(e));
        this.busy.set(false);
        this.selected = [];
        this.options.set([]);
      },
    });
  }
}
