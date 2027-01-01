import { Preferences } from '../preferences/preferences';
import { Component, inject, input, OnInit, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HallServiceInput, HallServiceItem, PricingType } from './hall-services.service';

@Component({
  selector: 'app-hall-service-form',
  imports: [ReactiveFormsModule],
  styleUrl: '../halls/halls.css',
  template: `<form [formGroup]="form" (ngSubmit)="submit()">
    <h2 class="wide">{{ p.t(service() ? 'Edit service' : 'Add service') }}</h2>
    <label class="wide"
      >{{ p.t('Service name')
      }}<input
        formControlName="name"
        maxlength="160"
        [placeholder]="p.t('Photography, hospitality, decoration…')"
        required
    /></label>
    <label
      >{{ p.t('Pricing')
      }}<select formControlName="pricingType">
        <option value="FIXED">{{ p.t('Fixed price') }}</option>
        <option value="PER_GUEST">{{ p.t('Price per guest') }}</option>
      </select></label
    >
    <label
      >{{
        p.t(form.controls.pricingType.value === 'FIXED' ? 'Price (ILS)' : 'Price per guest (ILS)')
      }}
      <input inputmode="decimal" formControlName="price" required
    /></label>
    <label class="wide"
      >{{ p.t('Description (optional)')
      }}<textarea formControlName="description" maxlength="1000"></textarea>
    </label>
    @if (error()) {
      <p class="wide" role="alert">{{ p.t(error()) }}</p>
    }
    <button class="action" [disabled]="busy()">{{ p.t('Save service') }}</button>
    <button type="button" class="action secondary" [disabled]="busy()" (click)="cancel.emit()">
      {{ p.t('Cancel') }}
    </button>
  </form>`,
})
export class HallServiceForm implements OnInit {
  p = inject(Preferences);
  service = input<HallServiceItem | null>(null);
  busy = input(false);
  save = output<HallServiceInput>();
  cancel = output<void>();
  error = signal('');
  form = inject(FormBuilder).nonNullable.group({
    name: '',
    pricingType: 'FIXED' as PricingType,
    price: '',
    description: '',
  });
  ngOnInit() {
    const s = this.service();
    if (s) this.form.patchValue({ ...s, description: s.description ?? '' });
  }
  submit() {
    const v = this.form.getRawValue();
    const price = v.price.trim();
    if (!v.name.trim()) return this.error.set('Enter a service name.');
    if (!/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(price))
      return this.error.set('Enter a price of zero or more with up to two decimal places.');
    this.error.set('');
    this.save.emit({
      name: v.name.trim(),
      pricingType: v.pricingType,
      price,
      description: v.description.trim() || null,
    });
  }
}
