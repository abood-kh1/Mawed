import { computed, inject, Injectable, signal } from '@angular/core';
import { Session } from '../auth/session';

@Injectable({ providedIn: 'root' })
export class Favorites {
  private user = inject(Session).user;
  private changes = signal(0);
  private key = computed(() => 'mawed.halls.' + this.user()?.id);
  ids = computed<string[]>(() => {
    this.changes();
    if (!this.user()) return [];
    try {
      const stored = JSON.parse(localStorage.getItem(this.key()) ?? '[]');
      return Array.isArray(stored)
        ? stored.filter((id) => typeof id === 'string' && /^[a-f0-9-]{36}$/i.test(id))
        : [];
    } catch {
      return [];
    }
  });
  toggle(id: string) {
    if (!this.user()) return;
    const ids = this.ids();
    localStorage.setItem(
      this.key(),
      JSON.stringify(ids.includes(id) ? ids.filter((x) => x !== id) : [id, ...ids]),
    );
    this.changes.update((n) => n + 1);
  }
}
