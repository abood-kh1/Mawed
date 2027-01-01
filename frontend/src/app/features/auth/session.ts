import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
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
  private bearer: string | null = null;
  get token() { return this.bearer; }

  login(email: string, password: string) {
    return this.http.post<{ user: Account; accessToken: string }>(
      environment.apiBaseUrl + '/auth/login', { email, password },
    ).pipe(tap(result => {
      this.bearer = result.accessToken;
      this.account.set(result.user);
    }));
  }

  google(credential:string,role?:'CUSTOMER'|'OWNER',link=false) {
    const path = link ? '/auth/google/link' : '/auth/google';
    return this.http.post<{user:Account;accessToken:string}>(environment.apiBaseUrl+path,{credential,role})
      .pipe(tap(result=>{
        if(link) return;
        this.bearer=result.accessToken;
        this.account.set(result.user);
      }));
  }

  register(fullName: string, email: string, password: string, role: 'CUSTOMER' | 'OWNER', phone?: string) {
    return this.http.post<Account>(environment.apiBaseUrl + '/auth/register', {
      fullName, email, password, role, phone,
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

  accounts(page: number, filters: Record<string,string> = {}) {
    const query = new URLSearchParams({page:String(page), limit:'5'});
    for (const [key,value] of Object.entries(filters)) if (value.trim()) query.set(key,value.trim());
    return this.protected<AccountsPage>('GET', '/users?' + query);
  }

  setStatus(id: string, isActive: boolean) {
    return this.protected<Account>('PATCH', '/users/' + encodeURIComponent(id) + '/status', { isActive });
  }

  logout() {
    this.bearer = null;
    this.account.set(null);
  }

  private protected<T>(method: 'GET' | 'PATCH', path: string, body?: unknown): Observable<T> {
    const token = this.token;
    if (!token) return throwError(() => new HttpErrorResponse({ status: 401 }));
    return this.http.request<T>(method, environment.apiBaseUrl + path, { body });
  }
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const api = new URL(environment.apiBaseUrl, location.origin);
  const url = new URL(request.url, location.origin);
  const dashboardRequest = ['/integrations/geocode', '/dashboard', '/reports/bookings', '/reports/bookings/export']
    .some(path => url.pathname === api.pathname + path);
  const personal = url.pathname === api.pathname + '/auth/google/link' || url.pathname === api.pathname + '/preferences' ||
    url.pathname === api.pathname + '/notifications' || url.pathname.startsWith(api.pathname + '/notifications/');
  const users = api.pathname + '/users';
  const bookings = api.pathname + '/bookings';
  const bookingRequest = url.pathname === bookings || url.pathname.startsWith(bookings + '/');
  const halls = api.pathname + '/halls';
  const services = api.pathname + '/services/';
  const hallRequest = url.pathname === halls + '/mine' || url.pathname.startsWith(services) ||
    (url.pathname.startsWith(halls + '/') &&
      (url.pathname.endsWith('/services/mine') || url.pathname.endsWith('/availability/mine'))) ||
    (request.method !== 'GET' && (url.pathname === halls || url.pathname.startsWith(halls + '/')));
  if (url.origin !== api.origin || !(personal || dashboardRequest || bookingRequest || hallRequest || url.pathname === api.pathname + '/auth/me' ||
    url.pathname === users || url.pathname.startsWith(users + '/'))) return next(request);

  const session = inject(Session);
  const token = session.token;
  if (!token) return next(request);
  return next(request.clone({ setHeaders: { Authorization: 'Bearer ' + token } })).pipe(
    catchError(error => {
      if (error instanceof HttpErrorResponse && error.status === 401 && token === session.token) session.logout();
      return throwError(() => error);
    }),
  );
};
