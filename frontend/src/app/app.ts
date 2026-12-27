import { SiteHeader } from './shared/site-header';
import { Component, computed, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Session } from './features/auth/session';
import { Preferences } from './features/preferences/preferences';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader],
  template: `<app-site-header />
    <main><router-outlet /></main>
    <footer class="wrap site-footer">
      <strong>{{ p.t('Mawed') }}</strong
      >{{ p.t('Wedding hall booking') }}
    </footer>`,
})
export class App {
  private session = inject(Session);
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
