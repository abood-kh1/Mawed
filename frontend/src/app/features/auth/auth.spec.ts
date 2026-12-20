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
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  const page = () => harness.routeNativeElement!;
  function fill(name: string, value: string) {
    const field = page().querySelector<HTMLInputElement>('[formControlName="' + name + '"]')!;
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

  it('redirects a signed-out visitor and validates registration before sending it', async () => {
    await harness.navigateByUrl('/account');
    expect(TestBed.inject(Router).url).toBe('/login');
    click('Create an account');
    expect(page().querySelectorAll('option').length).toBe(2);
    fill('fullName', ' Hall Owner ');
    fill('role', 'OWNER');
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
    expect(page().querySelector<HTMLInputElement>('[type=password]')!.value).toBe('');
    expect(TestBed.inject(Session).user()).toBeNull();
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
