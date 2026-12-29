import { GoogleButton } from './google-button';
import { Preferences } from '../preferences/preferences';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Account, AccountsPage, Session } from './session';

@Component({
  imports: [ReactiveFormsModule, RouterLink, GoogleButton],
  styleUrl: './auth.css',
  template: `
    <section aria-labelledby="account-title">
      @if (session.user(); as user) {
        <header>
          <h1 id="account-title">{{ p.t('My account') }}</h1>
          <button class="secondary" type="button" (click)="confirm.showModal()">
            {{ p.t('Sign out') }}
          </button>
        </header>
        <dialog #confirm aria-labelledby="logout-title">
          <h2 id="logout-title">{{ p.t('Sign out of Mawed?') }}</h2>
          <form method="dialog" class="row">
            <button type="submit" class="secondary" autofocus>{{ p.t('Cancel') }}</button>
            <button type="button" (click)="confirm.close(); logout()">{{ p.t('Sign out') }}</button>
          </form>
        </dialog>
        <div class="profile">
          <div class="identity">
            <span class="avatar" aria-hidden="true">{{
              user.fullName.charAt(0).toUpperCase()
            }}</span>
            <div>
              <h2>{{ user.fullName }}</h2>
              <bdi>{{ user.email }}</bdi>
            </div>
            <span class="badge">{{ p.t(user.role) }}</span>
          </div>
          <h2>{{ p.t('Personal information') }}</h2>
          <form class="details" [formGroup]="form" (ngSubmit)="save()">
            <label
              >{{ p.t('Full name') }}
              <input
                formControlName="fullName"
                autocomplete="name"
                maxlength="150"
                required
                [readOnly]="busy()"
              />
            </label>
            <label
              >{{ p.t('Phone (optional)') }}
              <input
                type="tel"
                dir="ltr"
                formControlName="phone"
                autocomplete="tel"
                maxlength="30"
                [readOnly]="busy()"
              />
            </label>
            <label class="email"
              >{{ p.t('Email') }}<input type="email" dir="ltr" [value]="user.email" readonly
            /></label>
            <div class="row">
              <a routerLink="/settings">{{ p.t('Settings') }}</a>
              <button type="submit" [disabled]="busy()">{{ p.t('Save profile') }}</button>
            </div>
          </form>
          <app-google-button [link]="true" />
        </div>
      } @else {
        <a routerLink="/login">{{ p.t('Sign in') }}</a>
      }
      @if (notice()) {
        <p role="status">{{ p.t(notice()) }}</p>
      }
      @if (error()) {
        <p role="alert">{{ p.t(error()) }}</p>
      }
      @if (session.user()?.role === 'ADMIN') {
        <h2>{{ p.t('Manage accounts') }}</h2>
        <form class="filters" [formGroup]="filters" (ngSubmit)="apply()">
          <label
            >{{ p.t('Search name or email')
            }}<input type="search" formControlName="search" maxlength="150"
          /></label>
          <label
            >{{ p.t('Role')
            }}<select formControlName="role">
              <option value="">{{ p.t('All roles') }}</option>
              <option value="CUSTOMER">{{ p.t('CUSTOMER') }}</option>
              <option value="OWNER">{{ p.t('OWNER') }}</option>
              <option value="ADMIN">{{ p.t('ADMIN') }}</option>
            </select></label
          >
          <label
            >{{ p.t('Status')
            }}<select formControlName="status">
              <option value="">{{ p.t('All statuses') }}</option>
              <option value="active">{{ p.t('Active') }}</option>
              <option value="inactive">{{ p.t('Inactive') }}</option>
            </select></label
          >
          <label
            >{{ p.t('Sort by')
            }}<select formControlName="sort">
              <option value="">{{ p.t('Created') }}</option>
              <option value="fullName">{{ p.t('Name') }}</option>
              <option value="email">{{ p.t('Email') }}</option>
            </select></label
          >
          <label
            >{{ p.t('Order')
            }}<select formControlName="direction">
              <option value="">{{ p.t('Descending') }}</option>
              <option value="ASC">{{ p.t('Ascending') }}</option>
            </select></label
          >
          <button type="submit" [disabled]="adminBusy()">{{ p.t('Apply filters') }}</button>
          <button type="button" [disabled]="adminBusy()" (click)="filters.reset(); apply()">
            {{ p.t('Reset') }}
          </button>
        </form>
        @if (adminBusy()) {
          <p role="status">{{ p.t('Loading accounts…') }}</p>
        }
        @if (page(); as list) {
          @if (list.items.length) {
            <table aria-label="User accounts">
              <thead>
                <tr>
                  <th>{{ p.t('Account') }}</th>
                  <th>{{ p.t('Role') }}</th>
                  <th>{{ p.t('Status') }}</th>
                  <th>{{ p.t('Action') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (account of list.items; track account.id) {
                  <tr>
                    <td>
                      <strong>{{ account.fullName }}</strong>
                      <div>{{ account.email }}</div>
                    </td>
                    <td>{{ p.t(account.role) }}</td>
                    <td>{{ p.t(account.isActive ? 'Active' : 'Inactive') }}</td>
                    <td>
                      @if (account.role !== 'ADMIN') {
                        <button
                          type="button"
                          [disabled]="adminBusy()"
                          (click)="toggle(account)"
                          [attr.aria-label]="
                            (account.isActive ? 'Deactivate ' : 'Reactivate ') + account.email
                          "
                        >
                          {{ p.t(account.isActive ? 'Deactivate' : 'Reactivate') }}
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
            <nav aria-label="Account pages">
              <button
                type="button"
                [disabled]="adminBusy() || list.page <= 1"
                (click)="load(list.page - 1)"
              >
                {{ p.t('Previous') }}
              </button>
              <span
                >{{ list.page }} of {{ list.totalPages }} · {{ list.total }}
                {{ list.total === 1 ? 'user' : 'users' }}</span
              >
              <button
                type="button"
                [disabled]="adminBusy() || list.page >= list.totalPages"
                (click)="load(list.page + 1)"
              >
                {{ p.t('Next') }}
              </button>
            </nav>
          } @else {
            <p role="status">{{ p.t('No accounts match these filters.') }}</p>
          }
        }
      }
    </section>
  `,
})
export class AccountPage implements OnInit {
  p = inject(Preferences);
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly form = inject(FormBuilder).nonNullable.group({ fullName: '', phone: '' });
  protected readonly filters = inject(FormBuilder).nonNullable.group({
    search: '',
    role: '',
    status: '',
    sort: '',
    direction: '',
  });
  private applied: Record<string, string> = {};

  protected apply() {
    if (this.adminBusy()) return;
    this.applied = this.filters.getRawValue();
    this.load(1);
  }

  protected readonly page = signal<AccountsPage | null>(null);
  protected readonly busy = signal(false);
  protected readonly adminBusy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  ngOnInit() {
    const user = this.session.user();
    if (!user) return;
    this.fill(user);
    this.busy.set(true);
    this.session
      .refresh()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (value) => {
          this.fill(value);
          if (value.role === 'ADMIN') this.load(1);
        },
        error: (err) => this.showError(err),
      });
  }

  private fill(user: Account) {
    this.form.setValue({ fullName: user.fullName, phone: user.phone ?? '' });
  }

  protected logout() {
    this.session.logout();
    this.page.set(null);
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  protected save() {
    if (this.busy()) return;
    const { fullName, phone } = this.form.getRawValue();
    this.notice.set('');
    this.error.set('');
    if (fullName.trim().length < 2 || fullName.trim().length > 150) {
      this.error.set('Enter a full name of 2 to 150 characters.');
      return;
    }
    if (
      phone.trim() &&
      (phone.trim().length > 30 || !/^(?=.*\p{Nd})\+?[\p{Nd} ()-]+$/u.test(phone.trim()))
    ) {
      this.error.set('Enter a valid phone number or leave it blank.');
      return;
    }
    this.busy.set(true);
    this.session
      .save(fullName.trim(), phone.trim() || null)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (user) => {
          this.fill(user);
          this.updateRow(user);
          this.notice.set('Profile saved.');
        },
        error: (err) => this.showError(err),
      });
  }

  protected load(page: number) {
    if (this.adminBusy()) return;
    this.error.set('');
    this.notice.set('');
    this.adminBusy.set(true);
    this.page.set(null);
    this.session
      .accounts(page, this.applied)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.adminBusy.set(false)),
      )
      .subscribe({
        next: (result) => this.page.set(result),
        error: (err) => this.showError(err),
      });
  }

  protected toggle(account: Account) {
    if (this.adminBusy()) return;
    this.error.set('');
    this.notice.set('');
    this.adminBusy.set(true);
    this.session
      .setStatus(account.id, !account.isActive)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.adminBusy.set(false);
          if (this.applied['status']) {
            const list = this.page();
            this.load(
              list && list.items.length === 1 ? Math.max(1, list.page - 1) : (list?.page ?? 1),
            );
          } else this.updateRow(updated);
          this.notice.set('Account status updated.');
        },
        error: (err) => {
          this.adminBusy.set(false);
          this.showError(err);
        },
      });
  }

  private updateRow(user: Account) {
    this.page.update(
      (page) =>
        page && {
          ...page,
          items: page.items.map((row) => (row.id === user.id ? user : row)),
        },
    );
  }

  private showError(error: { status?: number }) {
    this.notice.set('');
    this.error.set(
      error.status === 401
        ? 'Your session ended. Sign in again.'
        : error.status === 403
          ? 'You do not have permission for this action.'
          : 'Could not complete the request. Try again.',
    );
    if (error.status === 401 || error.status === 403) this.page.set(null);
  }
}
