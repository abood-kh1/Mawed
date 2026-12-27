import {Preferences} from '../preferences/preferences';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { Session } from './session';

@Component({
  imports: [ReactiveFormsModule],
  styleUrl: './auth.css',
  template: `
    <section aria-labelledby="auth-title">

      <h1 id="auth-title">{{ p.t(registering() ? 'Create account' : 'Sign in') }}</h1>
      <form [formGroup]="form" (ngSubmit)="submit()">
        @if (registering()) {
          <label>{{p.t('Full name')}} <input formControlName="fullName" autocomplete="name" maxlength="150" required></label>
          <label>{{p.t('Phone (optional)')}}<input type="tel" formControlName="phone" autocomplete="tel" maxlength="30"></label>
          <label>{{p.t('Account type')}}
            <select formControlName="role">
              <option value="CUSTOMER">{{p.t('Customer')}}</option>
              <option value="OWNER">{{p.t('Hall owner')}}</option>
            </select>
          </label>
        }
        <label>{{p.t('Email')}} <input type="email" formControlName="email" autocomplete="username" maxlength="254" required></label>
        <label>{{p.t('Password')}}
          <input type="password" formControlName="password" maxlength="128" required
            [attr.autocomplete]="registering() ? 'new-password' : 'current-password'">
        </label>
        @if (registering()) { <small>{{p.t('Use 12 to 128 characters.')}}</small>
          <label>{{p.t('Confirm password')}}<input type="password" formControlName="confirmPassword" autocomplete="new-password" maxlength="128" required></label> }
        @if (notice()) { <p role="status">{{ notice() }}</p> }
        @if (error()) { <p role="alert">{{ error() }}</p> }
        <button type="submit" [disabled]="busy()">
          {{ p.t(busy() ? 'Please wait…' : registering() ? 'Register' : 'Sign in') }}
        </button>
        <button type="button" [disabled]="busy()" (click)="toggle()">
          {{ p.t(registering() ? 'Back to sign in' : 'Create an account') }}
        </button>
      </form>
    </section>
  `,
})
export class AuthPage {
  p = inject(Preferences);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly registering = signal(false);
  protected readonly busy = signal(false);
  protected readonly notice = signal('');
  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    fullName: [''], phone: '', confirmPassword: '',
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
    role: ['CUSTOMER' as 'CUSTOMER' | 'OWNER'],
  });

  protected toggle() {
    this.registering.update(value => !value);
    this.form.controls.fullName.reset();
    this.form.controls.role.reset();
    this.form.controls.phone.reset();
    this.form.controls.confirmPassword.reset();
    this.form.controls.password.reset();
    this.error.set('');
    this.notice.set('');
  }

  protected submit() {
    if (this.busy()) return;
    this.error.set('');
    this.notice.set('');
    const { fullName, email, password, role, phone, confirmPassword } = this.form.getRawValue();
    const registering = this.registering();
    if (registering && fullName.trim().length < 2) {
      this.error.set('Enter a full name of at least 2 characters.');
      return;
    }
    if (this.form.controls.email.invalid) {
      this.error.set('Enter a valid email address.');
      return;
    }
    if (this.form.controls.password.invalid || (registering && (!password.trim() || password.length < 12))) {
      this.error.set(registering ? 'Enter a password of 12 to 128 characters.' : 'Enter your password.');
      return;
    }
    if (registering && password !== confirmPassword) {
      this.error.set('Passwords do not match.');
      return;
    }
    if (registering && phone.trim() && !/^(?=.*\p{Nd})\+?[\p{Nd} ()-]+$/u.test(phone.trim())) {
      this.error.set('Enter a valid phone number or leave it blank.');
      return;
    }
    this.busy.set(true);
    const result: Observable<unknown> = registering
      ? this.session.register(fullName.trim(), email, password, role, phone.trim() || undefined)
      : this.session.login(email, password);
    result.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        if (registering) {
          this.toggle();
          this.notice.set('Account created. Sign in to continue.');
        } else {
          this.form.controls.password.reset();
          void this.router.navigateByUrl('/account', { replaceUrl: true });
        }
      },
      error: err => {
        if (err.status === 429) this.error.set('Too many attempts. Try again in a minute.');
        else if (err.status === 409) this.error.set('An account already uses this email.');
        else if (err.status === 401) this.error.set('Invalid email or password.');
        else if (err.status === 400) this.error.set('Check your details and try again.');
        else this.error.set('Could not connect. Try again shortly.');
      },
    });
  }
}
