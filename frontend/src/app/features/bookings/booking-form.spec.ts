import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { BookingForm } from './booking-form';

describe('Booking form', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(BookingForm);
    fixture.componentRef.setInput('hall', { id: 'hall', capacity: 50 });
    fixture.detectChanges();
    return {
      fixture,
      form: fixture.componentInstance,
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('checks dates and capacity before requesting a quote', () => {
    const { form, http } = setup();
    form.form.setValue({ bookingDate: '2001-01-01', guestCount: 1 });
    form.check();
    expect(form.error()).toContain('today');
    form.form.setValue({ bookingDate: '2099-01-01', guestCount: 51 });
    form.check();
    expect(form.error()).toContain('50');
    http.verify();
  });

  it('uses the selected day and prevents quoting a known closed day', () => {
    const { form, fixture, http } = setup();
    fixture.componentRef.setInput('calendar', {
      month: '2099-01',
      today: '2099-01-01',
      days: [{ date: '2099-01-04', status: 'BLOCKED' }],
    });
    form.chooseDay('2099-01-04');
    expect(form.date()).toBe('2099-01-04');
    form.check();
    expect(form.error()).toContain('unavailable');
    http.verify();
  });

  it('discards the quote after a change and sends only booking inputs', () => {
    const { form, http } = setup();
    const input = { bookingDate: '2099-01-01', guestCount: 3 };
    form.form.setValue(input);
    form.check();
    const request = http.expectOne(environment.apiBaseUrl + '/bookings/quote');
    expect(request.request.body).toEqual({ ...input, hallId: 'hall', serviceIds: [] });
    request.flush({ totalPrice: '100.25', options: [], services: [] });
    expect(form.quote()?.totalPrice).toBe('100.25');
    form.form.patchValue({ guestCount: 4 });
    expect(form.quote()).toBeNull();
    form.submit();
    http.verify();
  });
});
