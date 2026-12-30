import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { HallForm } from './hall-form';
import { HallInput, HallsService } from './halls.service';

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
  it('shows a map link without repeating the place name or changing coordinates', () => {
    const fixture = TestBed.createComponent(HallForm);
    const form = fixture.componentInstance;
    const place = {
      name: 'قاعة الزيتون',
      formattedAddress: 'قاعة الزيتون، شارع الجامعة، غزة',
      latitude: 31.5,
      longitude: 34.45,
    };
    form.places.set([place]);
    fixture.detectChanges();
    const result: HTMLElement = fixture.nativeElement.querySelector('.places li');
    expect(result.textContent.split(place.name)).toHaveLength(2);
    expect(result.textContent).toContain('شارع الجامعة، غزة');
    const link = result.querySelector('a')!;
    expect(new URL(link.href).searchParams.get('query')).toBe('31.5,34.45');
    expect(form.form.value.latitude).toBeNull();
    result.querySelector('button')!.click();
    expect(form.form.value).toMatchObject({ latitude: 31.5, longitude: 34.45 });
    expect(form.places()).toHaveLength(0);
  });
  it('cancels an old search when the owner changes the address', () => {
    const fixture = TestBed.createComponent(HallForm);
    fixture.detectChanges();
    const form = fixture.componentInstance;
    form.form.patchValue({ city: 'Gaza' });
    form.search();
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne((req) => req.params.get('q') === 'Gaza');
    const address = fixture.nativeElement.querySelector('[formControlName="address"]');
    address.value = 'New street';
    address.dispatchEvent(new Event('input'));
    expect(request.cancelled).toBe(true);
    expect(form.searching()).toBe(false);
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
    component.form.patchValue({ ...hall, description: '', capacity: 0 });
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

  it('keeps an existing photo unless the owner removes it', () => {
    const fixture = TestBed.createComponent(HallForm);
    fixture.componentRef.setInput('hall', { ...hall, imageUrl: 'https://example.test/hall.jpg' });
    fixture.detectChanges();
    const form = fixture.componentInstance;
    const saved: HallInput[] = [];
    form.save.subscribe((input) => saved.push(input));
    form.selectPhoto(new File(['text'], 'test.txt', { type: 'text/plain' }));
    expect(form.error()).toContain('JPG');
    expect(form.preview()).toBe('https://example.test/hall.jpg');
    form.submit();
    expect(saved[0]).not.toHaveProperty('imageUrl');
    form.removePhoto();
    form.submit();
    expect(saved[1].imageUrl).toBeNull();
  });

  it('sends the photo and typed hall fields together', () => {
    const photo = new File(['test'], 'hall.jpg', { type: 'image/jpeg' });
    const http = TestBed.inject(HttpTestingController);
    TestBed.inject(HallsService)
      .save({ ...hall, photo })
      .subscribe();
    const request = http.expectOne((req) => req.url.endsWith('/halls'));
    const body = request.request.body as FormData;
    expect(body.get('photo')).toBe(photo);
    expect(JSON.parse(String(body.get('hall')))).toEqual(hall);
    request.flush({ id: 'created' });
    http.verify();
  });
});
