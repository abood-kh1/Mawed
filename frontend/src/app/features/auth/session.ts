import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

export type Role = 'CUSTOMER' | 'OWNER' | 'ADMIN';
export interface Account {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
}
export interface AccountsPage {
  items: Account[];
  page: number;
  total: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly http = inject(HttpClient);
  private readonly account = signal<Account | null>(null);
  readonly user = this.account.asReadonly();
  private token: string | null = null;

  login(email: string, password: string) {
    return this.http.post<{ user: Account; accessToken: string }>(
      environment.apiBaseUrl + '/auth/login', { email, password },
    ).pipe(tap(result => {
      this.token = result.accessToken;
      this.account.set(result.user);
    }));
  }

  register(fullName: string, email: string, password: string, role: 'CUSTOMER' | 'OWNER') {
    return this.http.post<Account>(environment.apiBaseUrl + '/auth/register', {
      fullName, email, password, role,
    });
  }

  refresh() {
    const token = this.token;
    return this.protected<Account>('GET', '/auth/me').pipe(tap(user => {
      if (token === this.token) this.account.set(user);
    }));
  }

  save(fullName: string, phone: string | null) {
    const token = this.token;
    return this.protected<Account>('PATCH', '/users/me', { fullName, phone }).pipe(tap(user => {
      if (token === this.token) this.account.set(user);
    }));
  }

  accounts(page: number) {
    return this.protected<AccountsPage>('GET', '/users?page=' + page + '&limit=5');
  }

  setStatus(id: string, isActive: boolean) {
    return this.protected<Account>('PATCH', '/users/' + encodeURIComponent(id) + '/status', { isActive });
  }

  logout() {
    this.token = null;
    this.account.set(null);
  }

  private protected<T>(method: 'GET' | 'PATCH', path: string, body?: unknown): Observable<T> {
    const token = this.token;
    if (!token) return throwError(() => new HttpErrorResponse({ status: 401 }));
    return this.http.request<T>(method, environment.apiBaseUrl + path, {
      body,
      headers: new HttpHeaders({ Authorization: 'Bearer ' + token }),
    }).pipe(catchError(error => {
      if (token === this.token && error instanceof HttpErrorResponse && error.status === 401) this.logout();
      return throwError(() => error);
    }));
  }
}
