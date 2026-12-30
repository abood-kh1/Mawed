import { Component, input, signal } from '@angular/core';
@Component({
  selector: 'app-hall-image',
  template: `@if (url() && failed() !== url()) {
      <img
        [src]="url()"
        alt=""
        loading="lazy"
        referrerpolicy="no-referrer"
        (error)="failed.set(url())"
      />
    } @else {
      <img class="placeholder" src="rings.svg" alt="No hall photo" />
    }`,
  styles: `
    :host {
      display: block;
      background: radial-gradient(ellipse at center,var(--panel),var(--blush));
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: var(--fit,cover);
    }
    .placeholder {
      object-fit: contain;
      box-sizing: border-box;
      padding: 4rem;
    }
  `,
})
export class HallImage {
  url = input.required<string | null>();
  failed = signal<string | null>(null);
}
