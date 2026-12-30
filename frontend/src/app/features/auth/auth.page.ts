import { GoogleButton } from './google-button';
import { Preferences } from '../preferences/preferences';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { Session } from './session';

@Component({
  imports: [ReactiveFormsModule, RouterLink, GoogleButton],
  styleUrl: './login.css',
  templateUrl: './auth.page.html',
})
export class AuthPage {
  p = inject(Preferences);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute).snapshot;
  readonly registering = this.route.routeConfig?.path === 'register';
  private readonly hall = this.route.queryParamMap.get('hall');
  readonly booking =
    this.hall && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(this.hall)
      ? { hall: this.hall }
      : null;
  readonly passwordFields = this.registering ? ['password', 'confirmPassword'] : ['password'];
  selected = signal(false);
  created = signal(false);
  secretVisible = signal('');
  roles = [
    {
      value: 'CUSTOMER',
      name: 'Customer',
      hint: 'Find a hall and request a booking',
      icon: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2Z',
    },
    {
      value: 'OWNER',
      name: 'Hall owner',
      hint: 'Manage halls and booking requests',
      icon: 'M2 9 12 3 22 9H2M5 12v6M10 12v6M14 12v6M19 12v6M2 21h20',
    },
  ] as const;
  protected readonly busy = signal(false);

  protected readonly error = signal('');
  protected readonly form = inject(FormBuilder).nonNullable.group({
    fullName: [''],
    phone: '',
    confirmPassword: '',
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
    role: ['CUSTOMER' as 'CUSTOMER' | 'OWNER'],
  });

  choose(role: 'CUSTOMER' | 'OWNER') {
    this.form.controls.role.setValue(role);
    this.secretVisible.set('');
    this.selected.set(true);
  }

  protected afterLogin() {
    const destination =
      this.booking && this.session.user()?.role === 'CUSTOMER'
        ? ['/halls', this.booking.hall]
        : ['/account'];
    void this.router.navigate(destination, { replaceUrl: true });
  }

  protected submit() {
    if (this.busy()) return;
    this.error.set('');

    const { fullName, email, password, role, phone, confirmPassword } = this.form.getRawValue();
    const registering = this.registering;
    if (registering && fullName.trim().length < 2) {
      this.error.set('Enter a full name of at least 2 characters.');
      return;
    }
    if (this.form.controls.email.invalid) {
      this.error.set('Enter a valid email address.');
      return;
    }
    if (
      this.form.controls.password.invalid ||
      (registering && (!password.trim() || password.length < 12))
    ) {
      this.error.set(
        registering ? 'Enter a password of 12 to 128 characters.' : 'Enter your password.',
      );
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
    result
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          if (registering) {
            this.form.reset();
            this.created.set(true);
          } else {
            this.form.controls.password.reset();
            this.afterLogin();
          }
        },
        error: (err) => {
          if (err.status === 429) this.error.set('Too many attempts. Try again in a minute.');
          else if (err.status === 409) this.error.set('An account already uses this email.');
          else if (err.status === 401) this.error.set('Invalid email or password.');
          else if (err.status === 400) this.error.set('Check your details and try again.');
          else this.error.set('Could not connect. Try again shortly.');
        },
      });
  }
}
