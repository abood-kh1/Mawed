import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
    } @else if (failed()) {
      <div class="row">
        <p role="alert">{{ p.t('Some halls are unavailable.') }}</p>
        <button type="button" class="secondary" (click)="load()">{{ p.t('Try again') }}</button>
      </div>
    }
    <div class="cards">
      @for (h of visible(); track h.id) {
        <app-hall-card [hall]="h" />
      } @empty {
        @if (!loading() && !failed()) {
          <div class="empty">
            <img src="rings.svg" width="52" alt="" />
            <p>{{ p.t('Save your favorite halls with the heart button.') }}</p>
          </div>
        }
      }
    </div>`,
})
export class FavoritesPage {
  p = inject(Preferences);
  private favorites = inject(Favorites);
  private catalog = inject(HallsService);
  private destroy = inject(DestroyRef);
  halls = signal<Hall[]>([]);
  failed = signal(false);
  loading = signal(false);
  visible() {
    return this.halls().filter((h) => this.favorites.ids().includes(h.id));
  }
  constructor() {
    this.load();
  }
  load() {
    if (this.loading()) return;
    const ids = this.favorites.ids();
    this.failed.set(false);
    if (!ids.length) return;
    this.loading.set(true);
    const loaded = new Map(this.halls().map((hall) => [hall.id, hall]));
    const requests = ids.map((id) => {
      const hall = loaded.get(id);
      return hall ? of(hall) : this.catalog.detail(id).pipe(catchError(() => of(null)));
    });
    forkJoin(requests)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((items) => {
        this.halls.set(items.filter((item): item is Hall => !!item));
        this.failed.set(items.includes(null));
        this.loading.set(false);
      });
  }
}
