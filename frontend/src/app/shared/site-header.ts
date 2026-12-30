import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Session } from '../features/auth/session';
import { Preferences } from '../features/preferences/preferences';
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  styleUrl: './site-header.css',
  template: `<header class="wrap" (keydown.escape)="open.set(false)">
    <a routerLink="/" class="brand" (click)="open.set(false)"
      ><img src="rings.svg" width="40" alt="" />{{ p.t('Mawed') }}</a
    >
    <nav id="links" [class.open]="open()" (click)="open.set(false)">
      <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">{{
        p.t('Home')
      }}</a>
      <a routerLink="/halls" routerLinkActive="active">{{ p.t('Browse halls') }}</a>
      @if (!user()) {
        <a routerLink="/" fragment="steps">{{ p.t('How it works') }}</a>
      }
      @if (user(); as u) {
        <a routerLink="/favorites" routerLinkActive="active">♡ {{ p.t('Favorites') }}</a>
        @if (u.role === 'OWNER') {
          <a routerLink="/my-halls" routerLinkActive="active">{{ p.t('My halls') }}</a>
        }
        <a routerLink="/bookings" routerLinkActive="active">{{ p.t('Bookings') }}</a>
        <a routerLink="/dashboard" routerLinkActive="active">{{ p.t('Dashboard') }}</a>
        <a routerLink="/notifications" routerLinkActive="active"
          >{{ p.t('Notifications') }}
          @if (p.unread()) {
            <b>{{ p.unread() }}</b>
          }
        </a>
        <a routerLink="/settings" routerLinkActive="active">{{ p.t('Settings') }}</a>
      }
    </nav>
    <div class="actions">
      @if (!user()) {
        <button
          class="action secondary"
          (click)="p.guestLanguage.set(p.language() === 'ar' ? 'en' : 'ar')"
        >
          {{ p.language() === 'ar' ? 'English' : 'العربية' }}
        </button>
      }
      @if (!user()) {
        <a routerLink="/register" class="signup">{{ p.t('Create account') }}</a>
      }
      <a class="btn action" [routerLink]="user() ? '/account' : '/login'" (click)="open.set(false)">{{
        p.t(user() ? 'My account' : 'Sign in')
      }}</a>
      <button
        class="menu secondary"
        aria-controls="links"
        [attr.aria-label]="p.t('Menu')"
        [attr.aria-expanded]="open()"
        (click)="open.set(!open())"
      >
        ☰
      </button>
    </div>
  </header>`,
})
export class SiteHeader {
  p = inject(Preferences);
  user = inject(Session).user;
  open = signal(false);
}
