import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { HallsPage } from './halls.page';

describe('Hall search', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'halls', component: HallsPage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  function search() {
    const request = http.expectOne((req) => req.url.endsWith('/halls'));
    request.flush({ items: [], total: 0, page: 1, totalPages: 0 });
    harness.detectChanges();
    return request.request.params;
  }

  it('shows the selected order and keeps Reset available when the options are closed', async () => {
    await harness.navigateByUrl('/halls?sort=capacity&direction=DESC&page=2');
    expect(search().get('sort')).toBe('capacity');
    const form = harness.routeNativeElement!.querySelector('form')!;
    const order = form.querySelector<HTMLSelectElement>('[formControlName="direction"]');
    expect(order?.value).toBe('DESC');
    form.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    harness.detectChanges();
    const reset = Array.from(form.querySelectorAll('button')).find(
      (button) => button.textContent.trim() === 'Reset',
    );
    expect(reset).toBeDefined();
    reset!.click();
    await harness.fixture.whenStable();
    const params = search();
    expect(params.get('page')).toBe('1');
    expect(params.get('sort')).toBe('dailyPrice');
    expect(params.get('direction')).toBe('ASC');
    expect(form.textContent).not.toContain('Reset');
  });

  it('rejects a reversed price range and allows the same price at both ends', async () => {
    const page = await harness.navigateByUrl('/halls?minPrice=120.11&maxPrice=120.1', HallsPage);
    http.expectNone((req) => req.url.endsWith('/halls'));
    const alert = () => harness.routeNativeElement!.querySelector('[role="alert"]');
    expect(alert()?.textContent).toContain('Minimum price exceeds maximum');

    page.filters.controls.minPrice.setValue('120.10');
    page.apply();
    await harness.fixture.whenStable();
    const params = search();
    expect(params.get('minPrice')).toBe('120.10');
    expect(params.get('maxPrice')).toBe('120.1');
    expect(alert()).toBeNull();
  });
});
