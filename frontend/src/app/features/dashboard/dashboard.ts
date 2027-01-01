import { Preferences } from '../preferences/preferences';
import { Component, inject, input, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Session } from '../auth/session';
import { Booking, bookingError } from '../bookings/bookings.service';

interface Summary {
  totalBookings: number;
  counts: Record<string, number>;
  recent: Booking[];
  totalHalls?: number;
  activeHalls?: number;
  totalUsers?: number;
  owners?: number;
  customers?: number;
}
@Component({
  selector: 'app-booking-table',
  styleUrl: './booking-table.css',
  template: ` @if (rows().length) {
      <table>
        <thead>
          <tr>
            <th>{{ p.t('Date') }}</th>
            <th>{{ p.t('Hall') }}</th>
            <th>{{ p.t('Customer') }}</th>
            <th>{{ p.t('Guests') }}</th>
            <th>{{ p.t('Status') }}</th>
            <th>{{ p.t('Total') }}</th>
          </tr>
        </thead>
        <tbody>
          @for (row of rows(); track row.id) {
            <tr>
              <td [attr.data-label]="p.t('Date')">
                <bdi>{{ row.bookingDate }}</bdi>
              </td>
              <td [attr.data-label]="p.t('Hall')">
                <bdi>{{ row.hall.name }}</bdi>
              </td>
              <td [attr.data-label]="p.t('Customer')">
                <bdi>{{ row.customer.fullName }}</bdi>
              </td>
              <td [attr.data-label]="p.t('Guests')">{{ row.guestCount }}</td>
              <td [attr.data-label]="p.t('Status')">
                <span class="badge" [attr.data-status]="row.status">{{ p.t(row.status) }}</span>
              </td>
              <td [attr.data-label]="p.t('Total')">
                <bdi>{{ row.totalPrice }} {{ p.t('ILS') }}</bdi>
              </td>
            </tr>
          }
        </tbody>
      </table>
    } @else {
      <p>{{ p.t('No bookings found.') }}</p>
    }`,
})
export class BookingTable {
  p = inject(Preferences);
  rows = input.required<Booking[]>();
}

@Component({
  imports: [BookingTable, RouterLink, ReactiveFormsModule],
  templateUrl: './dashboard.html',
  styleUrl: '../halls/halls.css',
  styles: [
    `
      .cards {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
      }
      strong {
        display: block;
        font-size: 2rem;
        color: var(--accent);
        margin-top: 0.4rem;
      }
      h2 {
        margin: 1.5rem 0 0.8rem;
      }
      meter {
        width: 100%;
        height: 1.2rem;
        accent-color: var(--rose);
      }
      meter::-webkit-meter-optimum-value {
        background: var(--rose);
      }
      .body {
        border-top: 3px solid var(--rose);
      }
    `,
  ],
})
export class Dashboard {
  p = inject(Preferences);
  user = inject(Session).user;
  private http = inject(HttpClient);
  private url = environment.apiBaseUrl + '/reports/bookings';
  summary = signal<Summary | null>(null);
  rows = signal<Booking[] | null>(null);
  error = signal('');
  busy = signal(false);
  statuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED'];
  filters = inject(FormBuilder).nonNullable.group({ from: '', to: '', status: '' });
  constructor() {
    this.http.get<Summary>(environment.apiBaseUrl + '/dashboard').subscribe({
      next: (data) => this.summary.set(data),
      error: (e) => this.error.set(bookingError(e)),
    });
    this.filters.valueChanges.subscribe(() => this.rows.set(null));
  }
  report(csv = false) {
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.filters.getRawValue()))
      if (value) params[key] = value;
    if (params['from'] && params['to'] && params['from'] > params['to']) {
      this.error.set('Start date must precede or match end date.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const done = () => this.busy.set(false);
    if (csv) {
      this.http
        .get(this.url + '/export', { params, responseType: 'blob' })
        .pipe(finalize(done))
        .subscribe({
          next: (file) => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(file);
            link.download = 'bookings.csv';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
          },
          error: (e) => this.error.set(bookingError(e)),
        });
    } else {
      this.http
        .get<Booking[]>(this.url, { params })
        .pipe(finalize(done))
        .subscribe({
          next: (rows) => this.rows.set(rows),
          error: (e) => this.error.set(bookingError(e)),
        });
    }
  }
}
