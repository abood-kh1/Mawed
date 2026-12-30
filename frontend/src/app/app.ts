import { SiteHeader } from './shared/site-header';
import { Component, computed, effect, inject } from '@angular/core';
import { RouterLink, RouterOutlet, Router } from '@angular/router';
import { Session } from './features/auth/session';
import { Preferences } from './features/preferences/preferences';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, RouterLink],
  template: `@if (!authScreen()) {
      <app-site-header />
    }
    <main [class.auth-screen]="authScreen()"><router-outlet /></main>
    @if (!authScreen()) {
      <footer class="site-footer">
        <div class="wrap row">
          <a routerLink="/" class="row"
            ><img width="38" src="rings.svg" alt="" /><strong>{{ p.t('Mawed') }}</strong></a
          >
          <nav>
            <a routerLink="/halls">{{ p.t('Browse halls') }}</a
            ><a routerLink="/" fragment="steps">{{ p.t('How it works') }}</a>
            <a [routerLink]="session.user() ? '/account' : '/login'">{{
              p.t(session.user() ? 'My account' : 'Sign in')
            }}</a>
          </nav>
          <small>© {{ year }} {{ p.t('Mawed') }}</small>
        </div>
      </footer>
    }`,
})
export class App {
  private router = inject(Router);
  authScreen() {
    return /^\/(login|register|forgot-password|reset-password)(?:[?#]|$)/.test(this.router.url);
  }
  year = new Date().getFullYear();
  protected session = inject(Session);
  private userId = computed(() => this.session.user()?.id);
  p = inject(Preferences);
  constructor() {
    effect((cleanup) => {
      const id = this.userId();
      this.p.settings.set(null);
      this.p.failed.set(false);
      this.p.unread.set(null);
      if (!id) return;
      const prefs = this.p.load().subscribe({
        next: (data) => this.p.settings.set(data),
        error: () => this.p.failed.set(true),
      });
      const inbox = this.p.inbox().subscribe({
        next: (data) => this.p.unread.set(data.unreadCount),
        error: () => this.p.unread.set(null),
      });
      cleanup(() => {
        prefs.unsubscribe();
        inbox.unsubscribe();
      });
    });
    effect(() => {
      const root = document.documentElement;
      const data = this.p.settings();
      root.lang = this.p.language();
      root.dir = root.lang === 'ar' ? 'rtl' : 'ltr';
      root.dataset['theme'] = data?.theme ?? 'light';
    });
  }
}
