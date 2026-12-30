import { Subscription } from 'rxjs';
import { HallCard } from '../halls/hall-card';
import { Hall, HallsService } from '../halls/halls.service';
import { Preferences } from '../preferences/preferences';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HealthService } from '../../core/services/health.service';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, HallCard],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing implements OnInit {
  p = inject(Preferences);
  halls = signal<Hall[]>([]);
  private catalog = inject(HallsService);
  categories = [
    { title: 'All halls', image: 'home/halls.jpg', params: {} },
    {
      title: 'Large celebrations',
      image: 'home/planners-day.jpg',
      params: { minCapacity: '300', sort: 'capacity', direction: 'DESC' },
    },
    {
      title: 'Lowest price',
      image: 'ballroom.jpg',
      params: { sort: 'dailyPrice', direction: 'ASC' },
    },
  ];
  orders = [
    { label: 'Lowest price', sort: 'dailyPrice', direction: 'ASC' },
    { label: 'Largest capacity', sort: 'capacity', direction: 'DESC' },
  ];
  orderParams: Record<string, string> = {};
  sort = signal(this.orders[0].label);
  loading = signal(false);
  listFailed = signal(false);
  private request?: Subscription;
  list(option: (typeof this.orders)[number]) {
    this.sort.set(option.label);
    this.orderParams = { sort: option.sort, direction: option.direction };
    this.request?.unsubscribe();
    this.loading.set(true);
    this.listFailed.set(false);
    this.request = this.catalog.list(false, 1, { limit: '3', ...this.orderParams }).subscribe({
      next: (page) => {
        this.halls.set(page.items);
        this.loading.set(false);
      },
      error: () => {
        this.listFailed.set(true);
        this.halls.set([]);
        this.loading.set(false);
      },
    });
  }
  steps = [
    ['Choose a hall', 'Compare prices, cities and capacity.'],
    ['Pick a date', 'Check availability and select extras.'],
    ['Send a request', 'Track the owner’s reply in Bookings.'],
  ];
  protected readonly state = signal<'checking' | 'connected' | 'unavailable'>('checking');

  constructor(private readonly health: HealthService) {}

  ngOnInit() {
    this.check();
  }

  protected check() {
    this.state.set('checking');
    this.health.check().subscribe({
      next: (result) => {
        this.state.set(
          result?.status === 'ok' && result.service === 'mawed-backend'
            ? 'connected'
            : 'unavailable',
        );
        if (this.state() === 'connected') this.list(this.orders[0]);
      },
      error: () => this.state.set('unavailable'),
    });
  }
}
