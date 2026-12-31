import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { Account, Session, authInterceptor } from './session';

describe('Account pages', () => {
  const api = environment.apiBaseUrl;
  const owner: Account = {
    id: 'owner', fullName: 'Hall Owner', email: 'owner@example.test',
    role: 'OWNER', isActive: true, phone: null,
  };
  const admin: Account = { ...owner, id: 'admin', email: 'admin@example.test', role: 'ADMIN' };
  const customer: Account = { ...owner, id: 'customer', email: 'customer@example.test', role: 'CUSTOMER' };
  const hall = 'a1000000-0000-4000-8000-000000000010';
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    // Hall pages also load their public availability calendar.
    http.match(req => req.url.endsWith('/availability')).forEach(req => req.flush({ month: '2030-03', today: '2030-03-01', days: [] }));
    http.match(api + '/auth/google/config').filter(req=>!req.cancelled).forEach(req=>req.flush({clientId:null}));
    http.verify();
  });

  const page = () => harness.routeNativeElement!;
  function fill(name: string, value: string) {
    const field = page().querySelector<HTMLInputElement>('[formControlName="' + name + '"], #' + name)!;
    field.value = value;
    field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
    harness.detectChanges();
  }

  function click(text: string) {
    const button = Array.from(page().querySelectorAll('button'))
      .find(b => b.textContent.trim() === text);
    expect(button).toBeDefined();
    button!.click();
    harness.detectChanges();
  }

  async function openAccount(user: Account) {
    TestBed.inject(Session).login(user.email, 'fixture').subscribe();
    http.expectOne(api + '/auth/login').flush({ user, accessToken: 'fixture' });
    await harness.navigateByUrl('/account');
    http.expectOne(api + '/auth/me').flush(user);
    harness.detectChanges();
  }

  async function signIn(user: Account) {
    fill('email', user.email);
    fill('password', 'fixture');
    click('Sign in');
    http.expectOne(api + '/auth/login').flush({ user, accessToken: 'fixture' });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('keeps the selected hall through registration and sign-in', async () => {
    await harness.navigateByUrl('/login?hall=' + hall + '&extra=ignored');
    expect(page().querySelector('.switch a')?.getAttribute('href')).toBe('/register?hall=' + hall);
    await harness.navigateByUrl('/register?hall=' + hall);
    expect(page().querySelector('.switch a')?.getAttribute('href')).toBe('/login?hall=' + hall);
    page().querySelector<HTMLButtonElement>('.choice')!.click();
    harness.detectChanges();
    fill('fullName', 'New Customer');
    fill('email', customer.email);
    fill('password', 'long enough for the test');
    fill('confirmPassword', 'long enough for the test');
    click('Register');
    http.expectOne(api + '/auth/register').flush(customer);
    harness.detectChanges();
    expect(page().querySelector('a.btn')?.getAttribute('href')).toBe('/login?hall=' + hall);

    await harness.navigateByUrl('/login?hall=' + hall);
    await signIn(customer);
    expect(TestBed.inject(Router).url).toBe('/halls/' + hall);
    http.expectOne(api + '/halls/' + hall).flush({ id: hall, name: 'Olive Hall' });
    http.expectOne(api + '/halls/' + hall + '/services').flush([]);
    harness.detectChanges();
    expect(page().querySelector('app-booking-form')).toBeTruthy();
  });

  it('keeps owners on their account page even when a hall is selected', async () => {
    await harness.navigateByUrl('/login?hall=' + hall);
    await signIn(owner);
    expect(TestBed.inject(Router).url).toBe('/account');
    http.expectOne(api + '/auth/me').flush(owner);
  });

  it('ignores a link in place of a hall id', async () => {
    await harness.navigateByUrl('/login?hall=https%3A%2F%2Fexample.test');
    expect(page().querySelector('.switch a')?.getAttribute('href')).toBe('/register');
    await signIn(customer);
    expect(TestBed.inject(Router).url).toBe('/account');
    http.expectOne(api + '/auth/me').flush(customer);
  });

  it('redirects a signed-out visitor and validates registration before sending it', async () => {
    await harness.navigateByUrl('/account');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(page().querySelector('a[href="/register"]')).toBeTruthy();
    await harness.navigateByUrl('/register');
    const roles = page().querySelectorAll<HTMLButtonElement>('.choice');
    expect(roles.length).toBe(2);
    roles[1].click();
    harness.detectChanges();
    fill('fullName', ' Hall Owner ');

    fill('email', owner.email);
    fill('password', 'short');
    click('Register');
    expect(page().querySelector('[role=alert]')?.textContent).toContain('12');
    http.expectNone(api + '/auth/register');
    fill('password', 'long enough for the test');
    click('Register');
    expect(page().textContent).toContain('Passwords do not match');
    fill('confirmPassword', 'long enough for the test');
    click('Register');
    const signup = http.expectOne({ method: 'POST', url: api + '/auth/register' });
    expect(signup.request.body).toMatchObject({ fullName: owner.fullName, role: 'OWNER' });
    signup.flush(owner, { status: 201, statusText: 'Created' });
    harness.detectChanges();
    expect(page().textContent).toContain('Account created');
    expect(page().querySelector('[type=password]')).toBeNull();
    expect(TestBed.inject(Session).user()).toBeNull();
  });

  it('shows the password length and lets a customer review the password', async () => {
    await harness.navigateByUrl('/register');
    page().querySelector<HTMLButtonElement>('.choice')!.click();
    harness.detectChanges();
    fill('password','abcdefghijk');
    expect(page().querySelector('.meter')?.textContent).toContain('11 / 128');
    const input = page().querySelector<HTMLInputElement>('#password')!;
    expect(input.type).toBe('password');
    page().querySelector<HTMLButtonElement>('[aria-controls="password"]')!.click();
    harness.detectChanges();
    expect(input.type).toBe('text');
    expect(page().querySelector<HTMLInputElement>('#confirmPassword')!.type).toBe('password');
  });

  it('requests a reset link and submits only the token and new password',async()=>{
    await harness.navigateByUrl('/forgot-password');
    fill('email',owner.email);
    click('Send reset link');
    const request=http.expectOne(api+'/auth/forgot-password');
    expect(request.request.body).toEqual({email:owner.email});
    request.flush({accepted:true});
    harness.detectChanges();
    expect(page().textContent).toContain('15 minutes');
    const token='a'.repeat(43);
    await harness.navigateByUrl('/reset-password#'+token);
    fill('password','long enough password');
    click('Reset password');
    http.expectNone(api+'/auth/reset-password');
    fill('confirm','long enough password');
    click('Reset password');
    const reset=http.expectOne(api+'/auth/reset-password');
    expect(reset.request.body).toEqual({token,password:'long enough password'});
    reset.flush({changed:true});
    harness.detectChanges();
    expect(page().textContent).toContain('Password changed');
  });

  it('uses the Google credential for registration and authenticates linking',()=>{
    const session=TestBed.inject(Session);
    session.google('fixture','OWNER').subscribe();
    const google=http.expectOne(api+'/auth/google');
    expect(google.request.body).toEqual({credential:'fixture',role:'OWNER'});
    expect(google.request.headers.has('Authorization')).toBe(false);
    google.flush({user:owner,accessToken:'fixture-token'});
    expect(session.user()?.role).toBe('OWNER');
    session.google('link',undefined,true).subscribe();
    const link=http.expectOne(api+'/auth/google/link');
    expect(link.request.headers.get('Authorization')).toBe('Bearer fixture-token');
    link.flush({linked:true});
  });

  it('saves only profile fields and removes the account view after a 401', async () => {
    await openAccount(owner);
    expect(page().textContent).not.toContain('Manage accounts');
    fill('phone', 'invalid');
    click('Save profile');
    http.expectNone(api + '/users/me');
    fill('phone', ' +970 1234567 ');
    click('Save profile');
    const save = http.expectOne({ method: 'PATCH', url: api + '/users/me' });
    expect(save.request.body).toEqual({ fullName: owner.fullName, phone: '+970 1234567' });
    save.flush({ ...owner, phone: '+970 1234567' });
    harness.detectChanges();
    expect(page().textContent).toContain('Profile saved');
    fill('phone', '');
    click('Save profile');
    const clear = http.expectOne(api + '/users/me');
    expect(clear.request.body.phone).toBeNull();
    clear.flush(null, { status: 401, statusText: 'Unauthorized' });
    harness.detectChanges();
    expect(page().textContent).toContain('Sign in again');
    expect(page().textContent).not.toContain(owner.email);
    expect(page().querySelector('form')).toBeNull();
  });

  it('applies filters from page one and shows empty results', async () => {
    await openAccount(admin);
    http.expectOne(api + '/users?page=1&limit=5').flush({ items: [], page:1,total:0,totalPages:0 });
    harness.detectChanges();
    fill('search','Hall Owner');
    fill('status','inactive');
    fill('sort','email');
    click('Apply filters');
    expect(page().textContent).toContain('Loading accounts');
    http.expectOne(api + '/users?page=1&limit=5&search=Hall+Owner&status=inactive&sort=email')
      .flush({ items: [], page:1,total:0,totalPages:0 });
    harness.detectChanges();
    expect(page().textContent).toContain('No accounts match');
  });

  it('shows a paged list to admins and only offers status changes for non-admins', async () => {
    await openAccount(admin);
    http.expectOne(api + '/users?page=1&limit=5').flush({
      items: [admin, owner], page: 1, total: 6, totalPages: 2,
    });
    harness.detectChanges();
    expect(page().querySelectorAll('tbody button').length).toBe(1);
    click('Deactivate');
    const patch = http.expectOne({ method: 'PATCH', url: api + '/users/owner/status' });
    expect(patch.request.body).toEqual({ isActive: false });
    patch.flush({ ...owner, isActive: false });
    harness.detectChanges();
    expect(page().textContent).toContain('Reactivate');
    click('Next');
    http.expectOne(api + '/users?page=2&limit=5').flush(null, { status: 403, statusText: 'Forbidden' });
    harness.detectChanges();
    expect(page().querySelector('table')).toBeNull();
    expect(page().textContent).toContain('permission');
  });
});
