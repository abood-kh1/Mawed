import { Preferences } from '../preferences/preferences';
import { Component, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Hall, HallsService } from './halls.service';
import { HallImage } from './hall-image';
import { Session } from '../auth/session';
import { BookingForm } from '../bookings/booking-form';
import { HallAvailability } from '../availability/hall-availability';
import { Favorites } from './favorites';
import { HallServiceItem, HallServicesApi } from '../hall-services/hall-services.service';

@Component({
  imports: [RouterLink, HallImage, BookingForm, HallAvailability],
  styleUrl: './hall-details.css',
  template: `
    <nav>
      <a routerLink="/halls">{{ p.t('All halls') }}</a>
      @if (hall(); as h) {
        @if (user()) {
          <button
            class="action secondary"
            [attr.aria-pressed]="favorites.ids().includes(h.id)"
            (click)="favorites.toggle(h.id)"
          >
            {{ favorites.ids().includes(h.id) ? '♥' : '♡' }} {{ p.t('Favorites') }}
          </button>
        }
      }
    </nav>
    @if (hall(); as h) {
      <button class="gallery" (click)="photo.showModal()" [attr.aria-label]="p.t('Enlarge photo')">
        <app-hall-image [url]="h.imageUrl" /><span>⤢ {{ p.t('Enlarge photo') }}</span>
      </button>
      <dialog #photo (click)="photo.close()">
        <app-hall-image [url]="h.imageUrl" /><button [attr.aria-label]="p.t('Close')">×</button>
      </dialog>
      <div class="layout">
        <article>
          <h1>{{ h.name }}</h1>
          <p>{{ h.city }} · {{ h.address }}</p>
          <div class="facts">
            <div>
              {{ p.t('Capacity') }}<strong>{{ h.capacity }} {{ p.t('guests') }}</strong>
            </div>
            <div>
              {{ p.t('Daily price')
              }}<strong
                ><bdi>{{ +h.dailyPrice }} ₪</bdi></strong
              >
            </div>
          </div>
          @if (h.description) {
            <h2>{{ p.t('About the hall') }}</h2>
            <p>{{ h.description }}</p>
          }
          @if (h.latitude != null && h.longitude != null) {
            <a
              [href]="
                'https://www.google.com/maps/search/?api=1&query=' + h.latitude + ',' + h.longitude
              "
              target="_blank"
              rel="noopener noreferrer"
              >{{ p.t('View on map') }} ↗</a
            >
          }
          <section aria-labelledby="services-title">
            <h2 id="services-title">{{ p.t('Optional services') }}</h2>
            @if (services(); as list) {
              <ul>
                @for (s of list; track s.id) {
                  <li>
                    <strong>{{ s.name }}</strong> · {{ s.price }} {{ p.t('ILS') }}
                    {{ p.t(s.pricingType === 'FIXED' ? 'fixed' : 'per guest') }}
                    @if (s.description) {
                      <p>{{ s.description }}</p>
                    }
                  </li>
                }
              </ul>
              @if (!list.length) {
                <p>{{ p.t('No additional services are offered.') }}</p>
              }
            } @else if (servicesError()) {
              <p role="alert">{{ p.t('Could not load the services.') }}</p>
            } @else {
              <p role="status">{{ p.t('Loading…') }}</p>
            }
          </section>
          <app-hall-availability
            #calendar
            [hallId]="h.id"
            [customer]="user()?.role === 'CUSTOMER'"
            [locked]="booking()?.busy() ?? false"
            [date]="booking()?.date() ?? ''"
            (pick)="booking()?.chooseDay($event)"
          />
        </article>
        @if (user()?.role === 'CUSTOMER') {
          <app-booking-form [hall]="h" [calendar]="calendar.view()" />
        } @else if (!user()) {
          <aside class="surface">
            <h2>{{ p.t('Request a full day') }}</h2>
            <p>{{ +h.dailyPrice }} {{ p.t('ILS / day') }}</p>
            <a class="btn action" routerLink="/login" [queryParams]="{ hall: h.id }">
              {{ p.t('Sign in to request a booking') }}
            </a>
          </aside>
        }
      </div>
    } @else if (error()) {
      <div class="empty" role="alert">{{ p.t(error()) }}</div>
    } @else {
      <div class="shimmer" role="status" [attr.aria-label]="p.t('Please wait…')"></div>
    }
  `,
})
export class HallDetails {
  p = inject(Preferences);
  user = inject(Session).user;
  favorites = inject(Favorites);
  booking = viewChild(BookingForm);
  hall = signal<Hall | null>(null);
  error = signal('');
  services = signal<HallServiceItem[] | null>(null);
  servicesError = signal(false);
  constructor() {
    const id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
    inject(HallsService)
      .detail(id)
      .subscribe({
        next: (h) => this.hall.set(h),
        error: (e) =>
          this.error.set(e.status === 404 ? 'Hall unavailable.' : 'Could not load the hall.'),
      });
    inject(HallServicesApi)
      .active(id)
      .subscribe({
        next: (list) => this.services.set(list),
        error: () => this.servicesError.set(true),
      });
  }
}
