import { Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { switchMap, finalize } from 'rxjs';
import { Inbox, Preferences } from './preferences';
import { Session } from '../auth/session';
@Component({
  imports: [RouterLink, DatePipe],
  styleUrl: '../auth/auth.css',
  styles: ['article + article { margin-top: 1rem; } .body h2 { margin-top: 0; }'],
  template: ` <section>
    <a routerLink="/account">{{ p.t('My account') }}</a>

    <header>
      <h1>{{ p.t('Notifications') }}</h1>
      @if (user()) {
        <button class="action secondary" [disabled]="busy()" (click)="load()">
          {{ p.t('Refresh') }}
        </button>
      }
    </header>
    @if (!user()) {
      <a routerLink="/login">{{ p.t('Sign in') }}</a>
    } @else {
      @if (busy()) {
        <p role="status">{{ p.t('Loading…') }}</p>
      }
      @if (error()) {
        <p role="alert">{{ p.t('Request failed') }}</p>
      }
      @if (updated()) {
        <p role="status">{{ p.t('Updated') }}</p>
      }
      @if (data(); as inbox) {
        <header>
          <p>{{ p.t('Unread') }} · {{ inbox.unreadCount }}</p>
          @if (inbox.unreadCount) {
            <button class="action" [disabled]="busy()" (click)="load(true)">
              {{ p.t('Mark all as read') }}
            </button>
          }
        </header>
        @for (item of inbox.items; track item._id) {
          <article class="body">
            <h2>{{ p.t(item.title) }}</h2>
            <p>{{ p.t(item.message) }}</p>
            <footer>
              <small dir="ltr">{{ item.createdAt | date: 'yyyy-MM-dd HH:mm' }}</small>
              @if (!item.isRead) {
                <button class="action" [disabled]="busy()" (click)="load(true, item._id)">
                  {{ p.t('Mark as read') }}
                </button>
              }
            </footer>
          </article>
        } @empty {
          <p>{{ p.t('No notifications') }}</p>
        }
      }
    }
  </section>`,
})
export class NotificationsPage {
  p = inject(Preferences);
  user = inject(Session).user;
  private destroy = inject(DestroyRef);
  data = signal<Inbox | null>(null);
  busy = signal(false);
  error = signal(false);
  updated = signal(false);
  constructor() {
    this.load();
  }
  load(mark = false, id?: string) {
    this.busy.set(true);
    this.error.set(false);
    this.updated.set(false);
    const request = mark ? this.p.read(id).pipe(switchMap(() => this.p.inbox())) : this.p.inbox();
    request
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (result) => {
          this.data.set(result);
          this.p.unread.set(result.unreadCount);
          this.updated.set(mark);
        },
        error: () => this.error.set(true),
      });
  }
}
