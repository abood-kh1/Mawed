import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Account, Session, authInterceptor } from './session';

describe('Auth session', () => {
  const base = environment.apiBaseUrl;
  const user: Account = {
    id: 'fixture', fullName: 'Test User', email: 'user@example.test',
    phone: null, role: 'OWNER', isActive: true,
  };
  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()] });
    const session = TestBed.inject(Session);
    const http = TestBed.inject(HttpTestingController);
    const login = () => {
      session.login(user.email, 'fixture only password').subscribe();
      const req = http.expectOne({ url: base + '/auth/login', method: 'POST' });
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush({ user, accessToken: 'fixture-token' });
    };
    return { session, http, login };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('holds a local session and supplies the bearer only to its protected API calls', () => {
    const { session, http, login } = setup();
    login();
    expect(session.user()).toEqual(user);
    session.refresh().subscribe();
    const req = http.expectOne({ url: base + '/auth/me', method: 'GET' });
    expect(req.request.headers.get('Authorization')).toBe('Bearer fixture-token');
    req.flush(user);
    session.logout();
    expect(session.user()).toBeNull();
    session.refresh().subscribe({ error: err => expect(err.status).toBe(401) });
    http.expectNone(base + '/auth/me');
  });

  it('keeps the token off other origins and public endpoints', () => {
    const {login,http,session}=setup();
    login();
    for(const url of ['https://example.org/api/users',base+'/health',base+'/users-extra']){
      TestBed.inject(HttpClient).get(url).subscribe({error:()=>{}});
      const req=http.expectOne(url);
      expect(req.request.headers.has('Authorization')).toBe(false);
      req.flush(null,{status:401,statusText:'Unauthorized'});
    }
    expect(session.user()).toEqual(user);
  });

  it('clears the session when the server denies an existing token', () => {
    const { session, http, login } = setup();
    login();
    session.refresh().subscribe({ error: err => expect(err.status).toBe(401) });
    http.expectOne(base + '/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(session.user()).toBeNull();
  });

  it('does not let an old, delayed request clear a newer login', () => {
    const { session, http, login } = setup();
    login();
    session.refresh().subscribe({ error: err => expect(err.status).toBe(401) });
    const old = http.expectOne(base + '/auth/me');
    session.logout();
    session.login(user.email, 'fixture only password').subscribe();
    http.expectOne(base + '/auth/login').flush({ user, accessToken: 'second-token' });
    old.flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(session.user()).toEqual(user);
  });
});
