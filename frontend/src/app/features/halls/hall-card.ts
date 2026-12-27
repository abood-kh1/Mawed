import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Hall } from './halls.service';
import { HallImage } from './hall-image';
import { Preferences } from '../preferences/preferences';

@Component({
  selector: 'app-hall-card',
  imports: [RouterLink, HallImage],
  template: `@let h = hall();
    <article>
      <app-hall-image [url]="h.imageUrl" />
      <strong class="badge">{{ h.dailyPrice }} {{ p.t('ILS / day') }}</strong>
      <div class="body">
        <h2>{{ h.name }}</h2>
        <p>{{ h.city }} · {{ h.capacity }} {{ p.t('guests') }}</p>
        @if (mine()) {
          <small>{{ p.t(h.isActive ? 'Active' : 'Inactive') }}</small><ng-content />
        } @else {
          <a [routerLink]="['/halls', h.id]">{{ p.t('View details →') }}</a>
        }
      </div>
    </article>`,
  styles: `
    article {
      position: relative;
      height: 100%;
      transition: box-shadow 0.2s;
    }
    article:hover {
      box-shadow: 0 10px 35px #723c3825;
    }
    app-hall-image {
      height: 13rem;
    }
    strong {
      position: absolute;
      inset-block-start: 1rem;
      inset-inline-start: 1rem;
      background: var(--panel);
      box-shadow: var(--shadow);
    }
    h2 {
      margin-top: 0;
    }
    a {
      display: block;
      border-top: 1px solid var(--line);
      padding-top: 0.85rem;
      margin-top: 1rem;
    }
    a:after {
      content: '';
      position: absolute;
      inset: 0;
    }
  `,
})
export class HallCard {
  hall = input.required<Hall>();
  mine = input(false);
  p = inject(Preferences);
}
