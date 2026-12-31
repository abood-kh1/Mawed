import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { authInterceptor, Session } from '../auth/session';
import { HallDetails } from '../halls/hall-details';
import { HallServiceForm } from './hall-service-form';
import { HallServicesPage } from './hall-services.page';
import { HallServiceInput, HallServiceItem } from './hall-services.service';

const base = environment.apiBaseUrl;
const item: HallServiceItem = {
  id: 'service',
  name: 'Hospitality',
  description: null,
  price: '5.00',
  pricingType: 'PER_GUEST',
  isActive: true,
};

describe('Hall service form', () => {
  function setup(service: HallServiceItem | null = null) {
    const fixture = TestBed.createComponent(HallServiceForm);
    fixture.componentRef.setInput('service', service);
    fixture.detectChanges();
    const saved: HallServiceInput[] = [];
    fixture.componentInstance.save.subscribe((v) => saved.push(v));
    return { component: fixture.componentInstance, saved };
  }
  it('rejects a blank name and an invalid price', () => {
    const { component, saved } = setup();
    component.form.patchValue({ name: ' ', price: '10' });
    component.submit();
    expect(component.error()).toContain('name');
    for (const price of ['', '-1', '1.005', 'abc']) {
      component.form.patchValue({ name: 'Photography', price });
      component.submit();
      expect(component.error()).toContain('price');
    }
    expect(saved).toHaveLength(0);
  });
  it('edits without sending protected fields or converting the price', () => {
    const { component, saved } = setup(item);
    component.submit();
    const { id, isActive, ...editable } = item;
    expect(saved).toEqual([editable]);
  });
});

describe('Hall services pages', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'hall' }) } },
        },
      ],
    });
    return TestBed.inject(HttpTestingController);
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sends the owner token when listing, adding and editing services', () => {
    const http = setup();
    TestBed.inject(Session).login('owner@example.test', 'fixture').subscribe();
    http
      .expectOne(base + '/auth/login')
      .flush({ user: { id: 'owner', role: 'OWNER' }, accessToken: 'fixture-token' });
    const page = TestBed.createComponent(HallServicesPage);
    page.detectChanges();
    const answer = (method: string, url: string, body: object) => {
      const req = http.expectOne({ method, url: base + url });
      expect(req.request.headers.get('Authorization')).toBe('Bearer fixture-token');
      req.flush(body);
    };
    const list = { hall: { id: 'hall', name: 'Olive', isActive: true }, items: [item] };
    answer('GET', '/halls/hall/services/mine', list);
    page.detectChanges();
    expect(page.nativeElement.textContent).toContain('5.00 ILS per guest');
    const { id, isActive, ...input } = item;
    page.componentInstance.open(null);
    page.componentInstance.save(input);
    answer('POST', '/halls/hall/services', item);
    answer('GET', '/halls/hall/services/mine', list);
    page.componentInstance.open(item);
    page.componentInstance.save(input);
    answer('PATCH', '/services/service', item);
    answer('GET', '/halls/hall/services/mine', list);
    expect(page.componentInstance.notice()).toBe('Service updated.');
  });

  it('shows active services inside the public hall details', () => {
    const http = setup();
    const page = TestBed.createComponent(HallDetails);
    http.expectOne(base + '/halls/hall').flush({
      id: 'hall',
      name: 'Olive',
      city: 'Hebron',
      address: 'Main',
      capacity: 100,
      dailyPrice: '1000.00',
      description: null,
      imageUrl: null,
      latitude: null,
      longitude: null,
      isActive: true,
    });
    const req = http.expectOne(base + '/halls/hall/services');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([item]);
    page.detectChanges();
    const calendar = http.expectOne((r) => r.url === base + '/halls/hall/availability');
    expect(calendar.request.headers.has('Authorization')).toBe(false);
    calendar.flush({ month: '2030-03', today: '2030-03-01', days: [] });
    page.detectChanges();
    expect(page.nativeElement.textContent).toContain('Hospitality');
    expect(page.nativeElement.textContent).toContain('5.00 ILS per guest');
  });
});
