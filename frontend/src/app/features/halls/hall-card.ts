import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Hall } from './halls.service';
import { HallImage } from './hall-image';
import { Preferences } from '../preferences/preferences';
import { Session } from '../auth/session';
import { Favorites } from './favorites';

@Component({
  selector: 'app-hall-card',
  imports: [RouterLink, HallImage],
  styleUrl: './hall-card.css',
  template: `
    @let h = hall();
    @let saved = favorites.ids().includes(h.id);
    <article>
      <div class="photo">
        <button class="open" [attr.aria-label]="h.name" (click)="preview.showModal()">
          <app-hall-image [url]="h.imageUrl" />
        </button>
        <strong
          ><bdi>{{ +h.dailyPrice }} ₪</bdi> / {{ p.t('day') }}</strong
        >
        @if (!mine()) {
          <button
            class="heart"
            [attr.aria-label]="
              p.t(saved ? 'Remove from favorites' : 'Save to favorites') + ' ' + h.name
            "
            [attr.aria-pressed]="saved"
            (click)="favorite()"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                [attr.fill]="saved ? 'currentColor' : 'none'"
                d="M12 20 4 12a5 5 0 1 1 7-7l1 1 1-1a5 5 0 1 1 7 7Z"
              />
            </svg>
          </button>
        }
      </div>
      <div class="info">
        <h2>
          <button (click)="preview.showModal()">{{ h.name }}</button>
        </h2>
        <div class="meta">
          <span
            ><svg viewBox="0 0 24 24">
              <path d="M12 22S4 15 4 10a8 8 0 1 1 16 0q0 5-8 12Z" />
              <circle cx="12" cy="10" r="2.5" /></svg
            >{{ h.city }}</span
          >
          <span
            ><svg viewBox="0 0 24 24">
              <circle cx="10" cy="7" r="4" />
              <path d="M2 21a8 8 0 0 1 16 0M16 4a4 4 0 0 1 0 7m1 2q5 1 5 7" /></svg
            >{{ h.capacity }} {{ p.t('guests') }}</span
          >
        </div>
        @if (mine()) {
          <small class="badge">{{ p.t(h.isActive ? 'Active' : 'Inactive') }}</small><ng-content />
        } @else {
          <div class="row">
            <button class="action secondary more" (click)="preview.showModal()">
              {{ p.t('Quick view') }}
            </button>
            <a class="btn action" [routerLink]="['/halls', h.id]">{{
              p.t(!user() || user()?.role === 'CUSTOMER' ? 'Book now' : 'View details')
            }}</a>
          </div>
        }
      </div>
    </article>
    <dialog
      #preview
      [attr.aria-label]="h.name"
      (click)="$event.target === preview && preview.close()"
    >
      <div>
        <app-hall-image [url]="h.imageUrl" />
        <button class="close" (click)="preview.close()" [attr.aria-label]="p.t('Close')">×</button>
        <div class="body">
          <h2>{{ h.name }}</h2>
          <p>{{ h.city }} · {{ h.address }}</p>
          <b>{{ h.capacity }} {{ p.t('guests') }} · {{ +h.dailyPrice }} {{ p.t('ILS / day') }}</b>
          @if (h.description) {
            <p>{{ h.description }}</p>
          }
          @if (!mine()) {
            <a class="btn action" [routerLink]="['/halls', h.id]">{{ p.t('View details →') }}</a>
          }
        </div>
      </div>
    </dialog>
  `,
})
export class HallCard {
  hall = input.required<Hall>();
  mine = input(false);
  p = inject(Preferences);
  user = inject(Session).user;
  favorites = inject(Favorites);
  private router = inject(Router);
  favorite() {
    if (!this.user()) return this.router.navigateByUrl('/login');
    this.favorites.toggle(this.hall().id);
    return;
  }
}
