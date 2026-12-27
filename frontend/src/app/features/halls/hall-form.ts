import { Preferences } from '../preferences/preferences';
import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Hall, HallInput } from './halls.service';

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
