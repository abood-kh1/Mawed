import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { Session } from '../auth/session';
import { HallServiceForm } from './hall-service-form';
import {
  HallServiceInput,
  HallServiceItem,
  HallServicesApi,
  OwnedServices,
  priceLabel,
} from './hall-services.service';

@Component({
  imports: [RouterLink, HallServiceForm],
  styleUrl: '../halls/halls.css',
  template: `<nav>
      <a routerLink="/my-halls">← My halls</a>
      <a [routerLink]="user() ? '/account' : '/login'">{{ user() ? 'My account' : 'Sign in' }}</a>
    </nav>
    <header>
      <h1>{{ data()?.hall?.name ?? 'Hall' }} services</h1>
      @if (data() && user() && !showForm()) {
        <button [disabled]="busy()" (click)="open(null)">Add service</button>
      }
    </header>
    @if (data()?.hall?.isActive === false) {
      <p>This hall is inactive, so visitors cannot see its services.</p>
    }
    @if (error()) {
      <p role="alert">{{ error() }}</p>
    }
    @if (notice()) {
      <p role="status">{{ notice() }}</p>
    }
    @if (busy()) {
      <p role="status">Please wait…</p>
    }
    @if (user() && showForm()) {
      <app-hall-service-form
        [service]="editing()"
        [busy]="busy()"
        (save)="save($event)"
        (cancel)="showForm.set(false); error.set('')"
      />
    } @else if (user() && data(); as result) {
      <div class="cards">
        @for (s of result.items; track s.id) {
          <article>
            <div class="body">
              <small>{{ s.isActive ? 'Active' : 'Inactive' }}</small>
              <h2>{{ s.name }}</h2>
              <strong>{{ priceLabel(s) }}</strong>
              @if (s.description) {
                <p>{{ s.description }}</p>
              }
              <footer>
                <button [disabled]="busy()" [attr.aria-label]="'Edit ' + s.name" (click)="open(s)">
                  Edit
                </button>
                <button
                  class="secondary"
                  [disabled]="busy()"
                  [attr.aria-label]="(s.isActive ? 'Deactivate ' : 'Reactivate ') + s.name"
                  (click)="toggle(s)"
                >
                  {{ s.isActive ? 'Deactivate' : 'Reactivate' }}
                </button>
              </footer>
            </div>
          </article>
        } @empty {
          <p>This hall has no services yet.</p>
        }
      </div>
    }`,
})
export class HallServicesPage implements OnInit {
  private readonly hallId = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  private readonly api = inject(HallServicesApi);
  readonly user = inject(Session).user;
  readonly priceLabel = priceLabel;
  data = signal<OwnedServices | null>(null);
  busy = signal(false);
  error = signal('');
  notice = signal('');
  editing = signal<HallServiceItem | null>(null);
  showForm = signal(false);

  ngOnInit() {
    this.load();
  }
  load() {
    this.busy.set(true);
    this.api.mine(this.hallId).subscribe({
      next: (result) => {
        this.data.set(result);
        this.busy.set(false);
      },
      error: (e) => this.fail(e),
    });
  }
  open(service: HallServiceItem | null) {
    this.notice.set('');
    this.error.set('');
    this.editing.set(service);
    this.showForm.set(true);
  }
  save(input: HallServiceInput) {
    const service = this.editing();
    this.change(
      this.api.save(this.hallId, input, service?.id),
      service ? 'Service updated.' : 'Service added.',
    );
  }
  toggle(service: HallServiceItem) {
    if (
      service.isActive &&
      !confirm('Deactivate ' + service.name + '? Customers will no longer see it.')
    )
      return;
    this.change(
      this.api.toggle(service),
      service.isActive ? 'Service deactivated.' : 'Service reactivated.',
    );
  }
  private change(request: Observable<HallServiceItem>, message: string) {
    if (this.busy()) return;
    this.notice.set('');
    this.error.set('');
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.showForm.set(false);
        this.notice.set(message);
        this.load();
      },
      error: (e) => this.fail(e),
    });
  }
  private fail(e: { status: number; error?: { message?: string | string[] } }) {
    this.busy.set(false);
    const message = e.error?.message;
    this.error.set(
      e.status === 401
        ? 'Session ended. Sign in again.'
        : e.status === 403
          ? 'You can only manage services of your own halls.'
          : e.status === 404
            ? 'Hall or service not found.'
            : e.status === 400 && message
              ? Array.isArray(message)
                ? message.join(' ')
                : message
              : 'Could not complete the request. Please try again.',
    );
  }
}
