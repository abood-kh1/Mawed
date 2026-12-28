import { Preferences } from '../preferences/preferences';
import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Hall, HallInput, HallsService, LocationResult } from './halls.service';

@Component({
  selector: 'app-hall-form',
  imports: [ReactiveFormsModule],
  styleUrl: './halls.css',
  template: ` <form [formGroup]="form" (ngSubmit)="submit()">
    <h2 class="wide">{{ p.t(hall() ? 'Edit hall' : 'Add hall') }}</h2>
    <label>{{ p.t('Hall name') }}<input formControlName="name" maxlength="160" required /></label>
    <label>{{ p.t('City') }}<input formControlName="city" maxlength="100" required /></label>
    <label class="wide"
      >{{ p.t('Address') }}<input formControlName="address" maxlength="300" required
    /></label>
    <label
      >{{ p.t('Capacity') }}<input type="number" min="1" formControlName="capacity" required
    /></label>
    <label
      >{{ p.t('Daily price (ILS)')
      }}<input inputmode="decimal" formControlName="dailyPrice" required
    /></label>
    <label class="wide"
      >{{ p.t('Description (optional)') }}<textarea formControlName="description"></textarea>
    </label>
    <label class="wide"
      >{{ p.t('Image URL (optional)') }}<input type="url" formControlName="imageUrl"
    /></label>
    <div class="wide location">
      <button type="button" class="secondary" (click)="search()" [disabled]="busy() || searching()">
        {{ p.t(searching() ? 'Searching…' : 'Find coordinates') }}
      </button>
      <small
        >{{ p.t('Search by city or address using') }}
        <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer"
          >Powered by Geoapify</a
        >
        ·
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer"
          >© OpenStreetMap contributors</a
        ></small
      >
      @if (message()) {
        <p role="status">{{ p.t(message()) }}</p>
      }
      @for (place of places(); track $index) {
        <button type="button" class="secondary" [disabled]="busy()" (click)="choose(place)">
          {{ place.name }} · {{ place.formattedAddress }} ({{ place.latitude }},
          {{ place.longitude }})
        </button>
      }
    </div>
    <label
      >{{ p.t('Latitude (optional)')
      }}<input type="number" step="any" min="-90" max="90" formControlName="latitude"
    /></label>
    <label
      >{{ p.t('Longitude (optional)')
      }}<input type="number" step="any" min="-180" max="180" formControlName="longitude"
    /></label>
    @if (error()) {
      <p class="wide" role="alert">{{ error() }}</p>
    }
    <button [disabled]="busy()">{{ p.t('Save hall') }}</button>
    <button type="button" class="secondary" [disabled]="busy()" (click)="cancel.emit()">
      {{ p.t('Cancel') }}
    </button>
  </form>`,
})
export class HallForm implements OnInit {
  p = inject(Preferences);
  hall = input<Hall | null>(null);
  busy = input(false);
  save = output<HallInput>();
  cancel = output<void>();
  error = signal('');
  form = inject(FormBuilder).nonNullable.group({
    name: '',
    city: '',
    address: '',
    capacity: [0, Validators.max(2147483647)],
    dailyPrice: '',
    description: '',
    imageUrl: '',
    latitude: null as number | null,
    longitude: null as number | null,
  });
  private halls = inject(HallsService);
  places = signal<LocationResult[]>([]);
  searching = signal(false);
  message = signal('');
  search() {
    const { city, address } = this.form.getRawValue();
    const query = [address.trim(), city.trim()].filter(Boolean).join(', ');
    this.places.set([]);
    if (query.length < 2 || query.length > 200 || !/\p{L}/u.test(query)) {
      this.message.set('Enter a city or address (2–200 characters).');
      return;
    }
    this.message.set('');
    this.searching.set(true);
    this.halls.geocode(query).subscribe({
      next: (places) => {
        this.searching.set(false);
        this.places.set(places);
        this.message.set(
          places.length
            ? 'Choose a location to fill the coordinates.'
            : 'No results. Enter coordinates manually.',
        );
      },
      error: () => {
        this.searching.set(false);
        this.message.set('Location search unavailable. Enter coordinates manually.');
      },
    });
  }
  choose(place: LocationResult) {
    this.form.patchValue({ latitude: place.latitude, longitude: place.longitude });
    this.places.set([]);
    this.message.set('Coordinates updated. Save the hall to keep them.');
  }
  ngOnInit() {
    const h = this.hall();
    if (h)
      this.form.patchValue({ ...h, description: h.description ?? '', imageUrl: h.imageUrl ?? '' });
  }
  submit() {
    const v = this.form.getRawValue();
    if (!v.name.trim() || !v.city.trim() || !v.address.trim())
      return this.error.set('Enter a name, city and address.');
    if (!Number.isInteger(v.capacity) || v.capacity < 1 || v.capacity > 2147483647)
      return this.error.set('Capacity must be a positive whole number.');
    if (!/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v.dailyPrice) || !/[1-9]/.test(v.dailyPrice))
      return this.error.set('Enter a positive price with up to two decimal places.');
    const imageUrl = v.imageUrl.trim() || null;
    if (imageUrl && (!URL.canParse(imageUrl) || !/^https?:\/\//i.test(imageUrl)))
      return this.error.set('Use an HTTP or HTTPS image URL.');
    if (this.form.invalid)
      return this.error.set('Check latitude (−90 to 90) and longitude (−180 to 180).');
    this.error.set('');
    this.save.emit({ ...v, description: v.description.trim() || null, imageUrl });
  }
}
