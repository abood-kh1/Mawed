import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Session, Role } from '../auth/session';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  const base = environment.apiBaseUrl;
  function setup(role: Role) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Session, useValue: { user: () => ({ role }) } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Dashboard);
    http.expectOne(base + '/dashboard').flush({
      totalBookings: 1,
      counts: { CONFIRMED: 1, PENDING: 0, REJECTED: 0, CANCELLED: 0 },
      recent: [
        {
          id: 'one',
          hall: { name: 'Olive' },
          customer: { fullName: 'Sami' },
          guestCount: 20,
          bookingDate: '2030-03-04',
          status: 'CONFIRMED',
          totalPrice: '3700.00',
        },
      ],
    });
    fixture.detectChanges();
    return { http, page: fixture.componentInstance, el: fixture.nativeElement as HTMLElement };
  }

  it('shows customer booking values with a label for every mobile field and hides reports', () => {
    const { el, http } = setup('CUSTOMER');
    expect(el.querySelector('form')).toBeNull();
    const cells = el.querySelectorAll('td');
    expect(Array.from(cells, (cell) => cell.dataset['label'])).toEqual([
      'Date',
      'Hall',
      'Customer',
      'Guests',
      'Status',
      'Total',
    ]);
    expect(cells[5].textContent).toContain('3700.00');
    http.verify();
  });

  it('rejects reversed dates before loading or downloading a report', () => {
    const { page, http } = setup('OWNER');
    page.filters.patchValue({ from: '2030-04-01', to: '2030-03-01' });
    page.report(true);
    expect(page.error()).toContain('Start date');
    expect(page.busy()).toBe(false);
    http.verify();
  });

  it('uses the same filters for the report and CSV and clears old rows when a filter changes', () => {
    const { page, http } = setup('ADMIN');
    const filters = { from: '2030-03-01', to: '2030-03-15', status: 'CONFIRMED' };
    page.filters.setValue(filters);
    page.report();
    const list = http.expectOne((r) => r.url === base + '/reports/bookings');
    list.flush([]);
    expect(page.rows()).toEqual([]);
    page.report(true);
    const file = http.expectOne((r) => r.url === base + '/reports/bookings/export');
    expect(file.request.params.toString()).toEqual(list.request.params.toString());
    for (const [key, value] of Object.entries(filters))
      expect(file.request.params.get(key)).toBe(value);
    expect(file.request.responseType).toBe('blob');
    file.flush(new Blob(), { status: 503, statusText: 'Unavailable' });
    expect(page.error()).toBeTruthy();
    expect(page.busy()).toBe(false);
    page.filters.patchValue({ status: 'PENDING' });
    expect(page.rows()).toBeNull();
    http.verify();
  });
});
