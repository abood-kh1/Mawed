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
        if (this.state() === 'connected')
          this.catalog
            .list(false, 1, { limit: '3' })
            .subscribe({
              next: (page) => this.halls.set(page.items),
              error: () => this.halls.set([]),
            });
      },
      error: () => this.state.set('unavailable'),
    });
  }
}
