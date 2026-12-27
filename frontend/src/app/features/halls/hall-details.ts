import { Preferences } from '../preferences/preferences';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Hall, HallsService } from './halls.service';
import { HallImage } from './hall-image';
import { Session } from '../auth/session';
import { BookingForm } from '../bookings/booking-form';

@Component({
  imports: [RouterLink, HallImage, BookingForm],
  styleUrl: './halls.css',
  template: ` <a routerLink="/halls">{{ p.t('All halls') }}</a>
    @if (hall(); as h) {
      <div class="details">
        <article class="detail">
          <app-hall-image [url]="h.imageUrl" />
          <div class="body">
            <h1>{{ h.name }}</h1>
            <p>{{ h.address }} · {{ h.city }}</p>
            <strong>{{ h.dailyPrice }} {{ p.t('ILS / day') }}</strong> · {{ h.capacity }}
            {{ p.t('guests') }}
            @if (h.description) {
              <p>{{ h.description }}</p>
            }
            @if (h.latitude !== null) {
              <p>Latitude {{ h.latitude }}</p>
            }
            @if (h.longitude !== null) {
              <p>Longitude {{ h.longitude }}</p>
            }
          </div>
        </article>
        @if (user()?.role === 'CUSTOMER') {
          <app-booking-form [hall]="h" />
        } @else if (!user()) {
          <a routerLink="/login">{{ p.t('Sign in to request a booking') }}</a>
        }
      </div>
    } @else if (error()) {
      <p role="alert">{{ error() }}</p>
    } @else {
      <p role="status">Loading hall…</p>
    }`,
})
export class HallDetails {
  p = inject(Preferences);
  user = inject(Session).user;
  hall = signal<Hall | null>(null);
  error = signal('');
  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
    inject(HallsService)
      .detail(id)
      .subscribe({
        next: (h) => this.hall.set(h),
        error: (e) =>
          this.error.set(e.status === 404 ? 'Hall unavailable.' : 'Could not load the hall.'),
      });
  }
}
