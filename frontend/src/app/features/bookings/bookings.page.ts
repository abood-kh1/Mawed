import { Preferences } from '../preferences/preferences';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Session } from '../auth/session';
import {
  Action,
  BookingDetails,
  BookingPage,
  BookingsService,
  bookingError,
} from './bookings.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  styleUrl: '../halls/halls.css',
  templateUrl: './bookings.html',
})
export class BookingsPage {
  p = inject(Preferences);
  user = inject(Session).user;
  private api = inject(BookingsService);
  result = signal<BookingPage | null>(null);
  details = signal<BookingDetails | null>(null);
  busy = signal(false);
  error = signal('');
  filters = inject(FormBuilder).nonNullable.group({
    search: '',
    status: '',
    sort: 'createdAt',
    direction: 'DESC',
  });
  constructor() {
    this.load();
  }
  load(page = 1) {
    this.details.set(null);
    this.busy.set(true);
    this.error.set('');
    this.api
      .list(page, this.filters.getRawValue())
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (data) => {
          this.result.set(data);
        },
        error: (e) => {
          this.error.set(bookingError(e));
          this.result.set(null);
        },
      });
  }
  showPrice(id: string) {
    if (this.details()?.id === id) return this.details.set(null);
    this.busy.set(true);
    this.error.set('');
    this.api
      .detail(id)
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (data) => this.details.set(data),
        error: (e) => this.error.set(bookingError(e)),
      });
  }
  change(id: string, action: Action) {
    const message =
      action === 'confirm'
        ? 'Confirm this booking and reject other pending requests for the same hall and day?'
        : action === 'cancel'
          ? 'Cancel this request?'
          : 'Reject this request?';
    if (!confirm(this.p.t(message))) return;
    this.busy.set(true);
    this.api.change(id, action).subscribe({
      next: () => this.load(),
      error: (e) => {
        this.error.set(bookingError(e));
        this.busy.set(false);
      },
    });
  }
}
