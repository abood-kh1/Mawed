import { Component, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Preferences } from './preferences';
import { Session } from '../auth/session';
@Component({
  imports: [RouterLink, ReactiveFormsModule],
  styleUrl: '../auth/auth.css',
  template: ` <section class="profile">
    <a routerLink="/account">{{ p.t('My account') }}</a>
    <header>
      <h1>{{ p.t('Settings') }}</h1>
    </header>
    @if (!user()) {
      <a routerLink="/login">{{ p.t('Sign in') }}</a>
    } @else if (p.settings()) {
      <form class="details" [formGroup]="form" (ngSubmit)="save()">
        <label
          >{{ p.t('Theme')
          }}<select formControlName="theme">
            <option value="light">{{ p.t('Light') }}</option>
            <option value="dark">{{ p.t('Dark') }}</option>
          </select></label
        >
        <label
          >{{ p.t('Language')
          }}<select formControlName="language">
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select></label
        >
        <label
          ><input type="checkbox" formControlName="emailNotifications" />{{
            p.t('Email notifications')
          }}</label
        >
        <button class="action" type="submit" [disabled]="busy()">{{ p.t('Save') }}</button>
      </form>
    } @else if (!p.failed()) {
      <p role="status">{{ p.t('Loading…') }}</p>
    }
    @if (p.failed() || error()) {
      <p role="alert">{{ p.t('Request failed') }}</p>
    }
    @if (saved()) {
      <p role="status">{{ p.t('Saved') }}</p>
    }
  </section>`,
})
export class SettingsPage {
  p = inject(Preferences);
  user = inject(Session).user;
  form = inject(FormBuilder).nonNullable.group({
    theme: 'light',
    language: 'ar',
    emailNotifications: true,
  });
  busy = signal(false);
  saved = signal(false);
  error = signal(false);
  constructor() {
    effect(() => {
      const data = this.p.settings();
      if (data) this.form.setValue(data, { emitEvent: false });
    });
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.saved.set(false));
  }
  save() {
    const account = this.user()?.id;
    this.busy.set(true);
    this.form.disable({ emitEvent: false });
    this.error.set(false);
    this.saved.set(false);
    const finish = () => {
      this.busy.set(false);
      this.form.enable({ emitEvent: false });
    };
    this.p.save(this.form.getRawValue()).subscribe({
      next: (data) => {
        finish();
        if (this.user()?.id === account) this.p.settings.set(data);
        this.saved.set(true);
      },
      error: () => {
        finish();
        this.error.set(true);
      },
    });
  }
}
