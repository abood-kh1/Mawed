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
    expect(form.querySelector<HTMLSelectElement>('[formControlName="direction"]')?.value).toBe('DESC');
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
});
