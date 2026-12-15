import { Component, OnInit, signal } from '@angular/core';
import { HealthService } from '../../core/services/health.service';

@Component({
  selector: 'app-landing',
  templateUrl: './landing.html',
  styleUrl: './landing.css',
})
export class Landing implements OnInit {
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
