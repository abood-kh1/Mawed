import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { HallForm } from './hall-form';
import { HallInput } from './halls.service';

describe('Hall form', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
  });
  it('keeps manual values on failure and applies a selected location', () => {
    const form = TestBed.createComponent(HallForm).componentInstance;
    const http = TestBed.inject(HttpTestingController);
    form.form.patchValue({ city: 'Hebron', latitude: 1, longitude: 2 });
    form.search();
    http
      .expectOne((req) => req.params.get('q') === 'Hebron')
      .flush({}, { status: 503, statusText: 'Unavailable' });
    expect(form.form.value.latitude).toBe(1);
    form.search();
    http
      .expectOne((req) => req.url.endsWith('/integrations/geocode'))
      .flush([{ name: 'Hebron', formattedAddress: 'Hebron', latitude: 31.5, longitude: 35.1 }]);
    expect(form.form.value.longitude).toBe(2);
    form.choose(form.places()[0]);
    expect(form.form.value).toMatchObject({ city: 'Hebron', latitude: 31.5, longitude: 35.1 });
    http.verify();
  });
  const hall = {
    name: 'Cedar',
    city: 'Hebron',
    address: 'Market Street',
    capacity: 90,
    dailyPrice: '100.25',
    description: null,
    latitude: null,
    longitude: null,
    imageUrl: null,
  };
  it('rejects invalid price and capacity before saving', () => {
    const fixture = TestBed.createComponent(HallForm);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const saved: HallInput[] = [];
    component.save.subscribe((value) => saved.push(value));
    component.form.patchValue({ ...hall, description: '', imageUrl: '', capacity: 0 });
    component.submit();
    expect(component.error()).toContain('Capacity');
    component.form.patchValue({ capacity: 100, dailyPrice: '1.005' });
    component.submit();
    expect(component.error()).toContain('price');
    expect(saved).toHaveLength(0);
  });
  it('edits a hall without sending protected fields or converting the price', () => {
    const fixture = TestBed.createComponent(HallForm);
    fixture.componentRef.setInput('hall', {
      ...hall,
      id: 'fixture',
      ownerId: 'owner',
      isActive: false,
    });
    fixture.detectChanges();
    const saved: HallInput[] = [];
    fixture.componentInstance.save.subscribe((value) => saved.push(value));
    fixture.componentInstance.submit();
    expect(saved).toEqual([hall]);
  });
});
