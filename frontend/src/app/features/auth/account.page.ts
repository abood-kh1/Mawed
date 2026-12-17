import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { Account, AccountsPage, Session } from './session';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  styleUrl: './auth.css',
  template: `
    <section aria-labelledby="account-title">
      <header>
        <a routerLink="/" class="home"><img src="rings.svg" width="38" height="30" alt="">Mawed home</a>
        @if (session.user()) {
          <button type="button" (click)="logout()">Sign out</button>
        }
      </header>
      <h1 id="account-title">My account</h1>
      @if (session.user(); as user) {
        <p>{{ user.email }} · {{ user.role }}</p>
        <form [formGroup]="form" (ngSubmit)="save()">
          <label>Full name
            <input formControlName="fullName" autocomplete="name" maxlength="150" required [readOnly]="busy()">
          </label>
          <label>Phone (optional)
            <input type="tel" formControlName="phone" autocomplete="tel" maxlength="30" [readOnly]="busy()">
          </label>
          <button type="submit" [disabled]="busy()">Save profile</button>
        </form>
      } @else {
        <a routerLink="/login">Sign in</a>
      }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (error()) { <p role="alert">{{ error() }}</p> }
      @if (session.user()?.role === 'ADMIN') {
        <h2>Manage accounts</h2>
        <button type="button" [disabled]="adminBusy()" (click)="load(page()?.page ?? 1)">Reload account list</button>
        @if (page(); as list) {
          <ul aria-label="User accounts">
            @for (account of list.items; track account.id) {
              <li>
                <div>
                  <strong>{{ account.fullName }}</strong>
                  <div>{{ account.email }}</div>
                  <small>{{ account.role }} · {{ account.isActive ? 'Active' : 'Inactive' }}</small>
                </div>
                @if (account.role !== 'ADMIN') {
                  <button type="button" [disabled]="adminBusy()" (click)="toggle(account)"
                    [attr.aria-label]="(account.isActive ? 'Deactivate ' : 'Reactivate ') + account.email">
                    {{ account.isActive ? 'Deactivate' : 'Reactivate' }}
                  </button>
                }
              </li>
            } @empty { <li>No accounts.</li> }
          </ul>
          <nav aria-label="Account pages">
            <button type="button" [disabled]="adminBusy() || list.page <= 1" (click)="load(list.page - 1)">Previous</button>
            <span>{{ list.page }} of {{ list.totalPages }} · {{ list.total }} users</span>
            <button type="button" [disabled]="adminBusy() || list.page >= list.totalPages" (click)="load(list.page + 1)">Next</button>
          </nav>
        }
      }
    </section>
  `,
})
export class AccountPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly form = inject(FormBuilder).nonNullable.group({ fullName: '', phone: '' });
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
    this.session.refresh().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
      next: value => {
        this.fill(value);
        if (value.role === 'ADMIN') this.load(1);
      },
      error: err => this.showError(err),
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
    if (phone.trim() && (phone.trim().length > 30 || !/^(?=.*\p{Nd})\+?[\p{Nd} ()-]+$/u.test(phone.trim()))) {
      this.error.set('Enter a valid phone number or leave it blank.');
      return;
    }
    this.busy.set(true);
    this.session.save(fullName.trim(), phone.trim() || null)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.busy.set(false))).subscribe({
        next: user => {
          this.fill(user);
          this.updateRow(user);
          this.notice.set('Profile saved.');
        },
        error: err => this.showError(err),
      });
  }

  protected load(page: number) {
    if (this.adminBusy()) return;
    this.error.set('');
    this.notice.set('');
    this.adminBusy.set(true);
    this.session.accounts(page).pipe(takeUntilDestroyed(this.destroyRef),
      finalize(() => this.adminBusy.set(false))).subscribe({
      next: result => this.page.set(result), error: err => this.showError(err),
    });
  }

  protected toggle(account: Account) {
    if (this.adminBusy()) return;
    this.error.set('');
    this.notice.set('');
    this.adminBusy.set(true);
    this.session.setStatus(account.id, !account.isActive).pipe(takeUntilDestroyed(this.destroyRef),
      finalize(() => this.adminBusy.set(false))).subscribe({
      next: updated => {
        this.updateRow(updated);
        this.notice.set('Account status updated.');
      },
      error: err => this.showError(err),
    });
  }

  private updateRow(user: Account) {
    this.page.update(page => page && ({
      ...page, items: page.items.map(row => row.id === user.id ? user : row),
    }));
  }

  private showError(error: { status?: number }) {
    this.notice.set('');
    this.error.set(error.status === 401 ? 'Your session ended. Sign in again.' :
      error.status === 403 ? 'You do not have permission for this action.' :
        'Could not complete the request. Try again.');
    if (error.status === 401 || error.status === 403) this.page.set(null);
  }
}
