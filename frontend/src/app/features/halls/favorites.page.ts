import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, catchError, of } from 'rxjs';
import { Favorites } from './favorites';
import { HallCard } from './hall-card';
import { Hall, HallsService } from './halls.service';
import { Preferences } from '../preferences/preferences';

@Component({
  imports: [HallCard, RouterLink],
  template: ` <header>
      <h1>{{ p.t('Favorites') }}</h1>
      <a routerLink="/halls">{{ p.t('Browse halls') }}</a>
    </header>
    @if (loading()) {
      <p role="status">{{ p.t('Please wait…') }}</p>
    } @else {
      @if (failed()) {
        <p role="alert">{{ p.t('Some halls are unavailable.') }}</p>
      }
      <div class="cards">
        @for (h of visible(); track h.id) {
          <app-hall-card [hall]="h" />
        } @empty {
          <div class="empty">
            <img src="rings.svg" width="52" alt="" />
            <p>{{ p.t('Save your favorite halls with the heart button.') }}</p>
          </div>
        }
      </div>
    }`,
})
export class FavoritesPage {
  p = inject(Preferences);
  private favorites = inject(Favorites);
  private catalog = inject(HallsService);
  halls = signal<Hall[]>([]);
  failed = signal(false);
  loading = signal(false);
  visible() {
    return this.halls().filter((h) => this.favorites.ids().includes(h.id));
  }
  constructor() {
    const ids = this.favorites.ids();
    if (!ids.length) return;
    this.loading.set(true);
    forkJoin(ids.map((id) => this.catalog.detail(id).pipe(catchError(() => of(null))))).subscribe(
      (items) => {
        this.halls.set(items.filter((item): item is Hall => !!item));
        this.failed.set(items.includes(null));
        this.loading.set(false);
      },
    );
  }
}
