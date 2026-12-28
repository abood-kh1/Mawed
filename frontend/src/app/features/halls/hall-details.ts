import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Hall, HallsService } from './halls.service';
import { HallImage } from './hall-image';
import {
  HallServiceItem,
  HallServicesApi,
  priceLabel,
} from '../hall-services/hall-services.service';

@Component({
  imports: [RouterLink, HallImage],
  styleUrl: './halls.css',
  template: ` <a routerLink="/halls">← All halls</a>
    @if (hall(); as h) {
      <article class="detail">
        <app-hall-image [url]="h.imageUrl" />
        <div class="body">
          <h1>{{ h.name }}</h1>
          <p>{{ h.address }} · {{ h.city }}</p>
          <strong>{{ h.dailyPrice }} ILS / day</strong> · {{ h.capacity }} guests
          @if (h.description) {
            <p>{{ h.description }}</p>
          }
          @if (h.latitude !== null) {
            <p>Latitude {{ h.latitude }}</p>
          }
          @if (h.longitude !== null) {
            <p>Longitude {{ h.longitude }}</p>
          }
          <section aria-labelledby="services-title">
            <h2 id="services-title">Additional services</h2>
            @if (services(); as list) {
              <ul>
                @for (s of list; track s.id) {
                  <li>
                    <strong>{{ s.name }}</strong> · {{ priceLabel(s) }}
                    @if (s.description) {
                      <p>{{ s.description }}</p>
                    }
                  </li>
                }
              </ul>
              @if (!list.length) {
                <p>No additional services are offered.</p>
              }
            } @else if (servicesError()) {
              <p role="alert">Could not load the services.</p>
            } @else {
              <p role="status">Loading services…</p>
            }
          </section>
        </div>
      </article>
    } @else if (error()) {
      <p role="alert">{{ error() }}</p>
    } @else {
      <p role="status">Loading hall…</p>
    }`,
})
export class HallDetails {
  hall = signal<Hall | null>(null);
  error = signal('');
  services = signal<HallServiceItem[] | null>(null);
  servicesError = signal(false);
  readonly priceLabel = priceLabel;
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
