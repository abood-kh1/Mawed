import { Preferences } from '../preferences/preferences';
import { Component, inject, input, OnDestroy, OnInit, output, signal } from '@angular/core';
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
    <div class="wide hall-photo">
      @if (preview()) {
        <img [src]="preview()" [alt]="p.t('Hall photo')" referrerpolicy="no-referrer" />
      }
      <div>
        <strong>{{ p.t('Hall photo (optional)') }}</strong>
        <small id="photo-help">{{ p.t('JPG, PNG or WebP, up to 5 MB.') }}</small>
      </div>
      <input
        #picker
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        (change)="selectPhoto(picker.files?.[0]); picker.value = ''"
      />
      <div class="row">
        <button
          type="button"
          class="secondary"
          aria-describedby="photo-help"
          [disabled]="busy()"
          (click)="picker.click()"
        >
          {{ p.t(preview() ? 'Change photo' : 'Choose photo') }}
        </button>
        @if (preview()) {
          <button type="button" class="secondary" [disabled]="busy()" (click)="removePhoto()">
            {{ p.t('Remove photo') }}
          </button>
        }
      </div>
    </div>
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
      <p class="wide" role="alert">{{ p.t(error()) }}</p>
    }
    <button [disabled]="busy()">{{ p.t('Save hall') }}</button>
    <button type="button" class="secondary" [disabled]="busy()" (click)="cancel.emit()">
      {{ p.t('Cancel') }}
    </button>
  </form>`,
})
export class HallForm implements OnInit, OnDestroy {
  p = inject(Preferences);
  hall = input<Hall | null>(null);
  busy = input(false);
  save = output<HallInput>();
  cancel = output<void>();
  error = signal('');
  preview = signal('');
  private photo?: File;
  form = inject(FormBuilder).nonNullable.group({
    name: '',
    city: '',
    address: '',
    capacity: [0, Validators.max(2147483647)],
    dailyPrice: '',
    description: '',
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
    if (h) {
      this.form.patchValue({ ...h, description: h.description ?? '' });
      this.preview.set(h.imageUrl ?? '');
    }
  }
  selectPhoto(file?: File) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size) {
      return this.error.set('Choose a valid JPG, PNG or WebP photo.');
    }
    if (file.size > 5 * 1024 * 1024) return this.error.set('The photo must be 5 MB or smaller.');
    this.removePhoto();
    this.photo = file;
    this.preview.set(URL.createObjectURL(file));
  }
  removePhoto() {
    if (this.photo) URL.revokeObjectURL(this.preview());
    this.photo = undefined;
    this.preview.set('');
    this.error.set('');
  }
  ngOnDestroy() {
    if (this.photo) URL.revokeObjectURL(this.preview());
  }
  submit() {
    const v = this.form.getRawValue();
    if (!v.name.trim() || !v.city.trim() || !v.address.trim())
      return this.error.set('Enter a name, city and address.');
    if (!Number.isInteger(v.capacity) || v.capacity < 1 || v.capacity > 2147483647)
      return this.error.set('Capacity must be a positive whole number.');
    if (!/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v.dailyPrice) || !/[1-9]/.test(v.dailyPrice))
      return this.error.set('Enter a positive price with up to two decimal places.');
    if (this.form.invalid)
      return this.error.set('Check latitude (−90 to 90) and longitude (−180 to 180).');
    this.error.set('');
    const input: HallInput = { ...v, description: v.description.trim() || null };
    if (this.photo) input.photo = this.photo;
    else if (!this.preview()) input.imageUrl = null;
    this.save.emit(input);
  }
}
