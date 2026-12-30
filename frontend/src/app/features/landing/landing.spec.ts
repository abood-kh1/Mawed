import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { provideRouter } from '@angular/router';
import { Landing } from './landing';

describe('Landing', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const fixture = TestBed.createComponent(Landing);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    const request = () =>
      http.expectOne({ method: 'GET', url: environment.apiBaseUrl + '/health' });
    return { fixture, request, page: fixture.nativeElement as HTMLElement };
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows progress until the expected service responds', () => {
    const { fixture, page, request } = setup();
    expect(page.textContent).toContain('Checking connection');
    request().flush({ status: 'ok', service: 'mawed-backend' });
    fixture.detectChanges();
    expect(page.textContent).toContain('Backend connected');
    const halls = TestBed.inject(HttpTestingController).expectOne(
      (req) => req.url === environment.apiBaseUrl + '/halls',
    );
    expect(halls.request.params.get('limit')).toBe('3');
    halls.flush({
      items: [
        {
          id: 'example',
          name: 'Rose Hall',
          city: 'Gaza',
          capacity: 100,
          dailyPrice: '55.00',
          imageUrl: null,
        },
      ],
    });
    fixture.detectChanges();
    expect(page.textContent).toContain('Rose Hall');
  });

  it('allows retry after an HTTP failure and rejects unexpected responses', () => {
    const { fixture, page, request } = setup();
    request().flush(null, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(page.textContent).toContain('Backend unavailable');
    page.querySelector<HTMLButtonElement>('.connection button')!.click();
    request().flush({ status: 'ok', service: 'other' });
    fixture.detectChanges();
    expect(page.textContent).toContain('Backend unavailable');
  });
});
