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
  template: ` <section>
    <a routerLink="/account">{{ p.t('My account') }}</a>
    <h1>{{ p.t('Notifications') }}</h1>
    @if (!user()) {
      <a routerLink="/login">Sign in</a>
    } @else {
      <button [disabled]="busy()" (click)="load()">{{ p.t('Refresh') }}</button>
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
            <button [disabled]="busy()" (click)="load(true)">{{ p.t('Mark all as read') }}</button>
          }
        </header>
        @for (item of inbox.items; track item._id) {
          <article>
            <h2>{{ p.t(item.title) }}</h2>
            <p>{{ item.message }}</p>
            <footer>
              <small>{{ item.createdAt | date: 'yyyy-MM-dd HH:mm' }}</small>
              @if (!item.isRead) {
                <button [disabled]="busy()" (click)="load(true, item._id)">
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
