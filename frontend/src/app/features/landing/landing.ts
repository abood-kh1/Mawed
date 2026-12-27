import { Preferences } from '../preferences/preferences';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HealthService } from '../../core/services/health.service';
import { Session } from '../auth/session';

@Component({
  selector: 'app-landing',
  imports: [RouterLink],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing implements OnInit {
  p = inject(Preferences);
  protected readonly user = inject(Session).user;
  protected readonly state = signal<'checking' | 'connected' | 'unavailable'>('checking');

  constructor(private readonly health: HealthService) {}

  ngOnInit() {
    this.check();
  }

  protected check() {
    this.state.set('checking');
    this.health.check().subscribe({
      next: (result) =>
        this.state.set(
          result?.status === 'ok' && result.service === 'mawed-backend'
            ? 'connected'
            : 'unavailable',
        ),
      error: () => this.state.set('unavailable'),
    });
  }
}
