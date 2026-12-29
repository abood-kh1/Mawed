import { Component, DestroyRef, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Preferences } from '../preferences/preferences';
import { Session } from './session';

@Component({
  imports: [RouterLink, ReactiveFormsModule],
  styleUrl: './login.css',
  template: `
    <nav>
      <a routerLink="/">{{ p.t('Home') }}</a>
      <button class="secondary" (click)="p.guestLanguage.set(p.language() === 'ar' ? 'en' : 'ar')">
        {{ p.language() === 'ar' ? 'English' : 'العربية' }}
      </button>
    </nav>
    <section>
      <div class="brand"><img src="rings.svg" width="38" alt="" />{{ p.t('Mawed') }}</div>
      <h1>{{ p.t(reset ? 'Reset password' : 'Forgot password?') }}</h1>
      @if (done()) {
        <p role="status">
          {{
            p.t(
              reset
                ? 'Password changed. Sign in again.'
                : 'If the account is active, check your email for a link valid for 15 minutes.'
            )
          }}
        </p>
      } @else if (reset && !token) {
        <p role="alert">{{ p.t('This link is invalid or expired.') }}</p>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" (input)="error.set('')">
          @if (reset) {
            <label
              >{{ p.t('New password')
              }}<input
                type="password"
                formControlName="password"
                autocomplete="new-password"
                required
                maxlength="128"
            /></label>
            <small
              >{{ p.t('Use 12 to 128 characters.') }}
              <bdi>{{ form.controls.password.value.length }} / 128</bdi></small
            >
            <label
              >{{ p.t('Confirm password')
              }}<input
                type="password"
                formControlName="confirm"
                autocomplete="new-password"
                required
                maxlength="128"
            /></label>
          } @else {
            <label
              >{{ p.t('Email')
              }}<input
                type="email"
                dir="ltr"
                formControlName="email"
                autocomplete="email"
                required
                maxlength="254"
            /></label>
          }
          @if (error()) {
            <p role="alert">{{ p.t(error()) }}</p>
          }
          <button type="submit" [disabled]="busy()">
            {{ p.t(busy() ? 'Please wait…' : reset ? 'Reset password' : 'Send reset link') }}
          </button>
        </form>
      }
      @if (reset && !done()) {
        <p class="switch">
          <a routerLink="/forgot-password">{{ p.t('Request a new link') }}</a>
        </p>
      }
      <p class="switch">
        <a routerLink="/login">{{ p.t('Back to sign in') }}</a>
      </p>
    </section>
  `,
})
export class RecoveryPage {
  p = inject(Preferences);
  private route = inject(ActivatedRoute).snapshot;
  private http = inject(HttpClient);
  private session = inject(Session);
  private destroy = inject(DestroyRef);
  reset = this.route.routeConfig?.path === 'reset-password';
  token = this.route.fragment ?? '';
  busy = signal(false);
  done = signal(false);
  error = signal('');
  form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: '',
    confirm: '',
  });

  constructor() {
    if (this.reset && this.token) history.replaceState(history.state, '', location.pathname);
  }

  submit() {
    if (this.busy()) return;
    const { email, password, confirm } = this.form.getRawValue();
    if (!this.reset && this.form.controls.email.invalid)
      return this.error.set('Enter a valid email address.');
    if (this.reset && (password.length < 12 || password.length > 128 || !password.trim()))
      return this.error.set('Enter a password of 12 to 128 characters.');
    if (this.reset && password !== confirm) return this.error.set('Passwords do not match.');
    this.busy.set(true);
    this.error.set('');
    this.http
      .post(
        environment.apiBaseUrl + (this.reset ? '/auth/reset-password' : '/auth/forgot-password'),
        this.reset ? { token: this.token, password } : { email },
      )
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          if (this.reset) this.session.logout();
          this.form.reset();
          this.token = '';
          this.done.set(true);
        },
        error: (e) =>
          this.error.set(
            e.status === 429
              ? 'Too many attempts. Try again in a minute.'
              : this.reset && e.status === 400
                ? 'This link is invalid or expired.'
                : 'Could not complete the request. Try again.',
          ),
      });
  }
}
