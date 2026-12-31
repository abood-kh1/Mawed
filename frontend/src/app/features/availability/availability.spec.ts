import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { authInterceptor, Session } from '../auth/session';
import { AvailabilityCalendar } from './availability-calendar';
import { AvailabilityPage } from './availability.page';
import { OwnerMonth, shiftMonth } from './availability.service';

const base = environment.apiBaseUrl + '/halls/hall/availability';
const month: OwnerMonth = {
  hall: { id: 'hall', name: 'Olive', isActive: true },
  month: '2030-03',
  today: '2030-03-02',
  days: Array.from({ length: 31 }, (_, i) => {
    const date = '2030-03-' + String(i + 1).padStart(2, '0');
    const status =
      i < 1 ? 'PAST' : i === 4 ? 'BOOKED' : i === 5 || i === 6 ? 'BLOCKED' : 'AVAILABLE';
    return { date, status } as OwnerMonth['days'][number];
  }),
};

describe('Availability', () => {
  let http: HttpTestingController;
  function configure() {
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
    http = TestBed.inject(HttpTestingController);
  }
  function setup() {
    configure();
    TestBed.inject(Session).login('owner@example.test', 'fixture').subscribe();
    http
      .expectOne(environment.apiBaseUrl + '/auth/login')
      .flush({ user: { id: 'owner', role: 'OWNER' }, accessToken: 'fixture-token' });
    return http;
  }
  afterEach(() => http.verify());

  it('moves between months across year ends', () => {
    configure();
    expect(shiftMonth('2030-12', 1)).toBe('2031-01');
    expect(shiftMonth('2030-01', -1)).toBe('2029-12');
  });

  it('aligns the first day and blocks selection of past and booked days', () => {
    configure();
    const fixture = TestBed.createComponent(AvailabilityCalendar);
    fixture.componentRef.setInput('view', month);
    fixture.componentRef.setInput('selectable', true);
    fixture.detectChanges();
    // 1 March 2030 is a Friday, so five blanks come before it.
    expect(fixture.componentInstance.leading()).toHaveLength(5);
    const cells: HTMLButtonElement[] = Array.from(
      fixture.nativeElement.querySelectorAll('.grid button'),
    );
    expect(cells).toHaveLength(31);
    expect(cells[0].disabled).toBe(true);
    expect(cells[4].disabled).toBe(true);
    expect(cells[5].disabled).toBe(false);
    expect(cells[10].disabled).toBe(false);
  });

  it('closes and reopens selected days in one request each, with the owner token', () => {
    const http = setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(AvailabilityPage);
    fixture.detectChanges();
    const answer = (method: string, url: string, body: object, expectBody?: object) => {
      const req = http.expectOne((r) => r.method === method && r.url === url);
      expect(req.request.headers.get('Authorization')).toBe('Bearer fixture-token');
      if (expectBody) expect(req.request.body).toEqual(expectBody);
      req.flush(body);
    };
    answer('GET', base + '/mine', month);
    const page = fixture.componentInstance;
    for (const d of ['2030-03-12', '2030-03-10', '2030-03-06', '2030-03-07']) page.toggle(d);
    expect(page.toClose()).toEqual(['2030-03-10', '2030-03-12']);
    expect(page.toReopen()).toEqual(['2030-03-06', '2030-03-07']);
    page.reason = ' Maintenance ';
    page.close();
    answer(
      'POST',
      base + '/block',
      { blocked: ['2030-03-10', '2030-03-12'], alreadyBlocked: [] },
      {
        dates: ['2030-03-10', '2030-03-12'],
        reason: 'Maintenance',
      },
    );
    answer('GET', base + '/mine', month);
    expect(page.notice()).toContain('2');
    expect(page.selected()).toEqual([]);
    page.toggle('2030-03-06');
    page.reopen();
    answer(
      'POST',
      base + '/unblock',
      { unblocked: ['2030-03-06'], notBlocked: [] },
      {
        dates: ['2030-03-06'],
      },
    );
    answer('GET', base + '/mine', month);
  });

  it('explains a refusal caused by a confirmed booking', () => {
    const http = setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(AvailabilityPage);
    fixture.detectChanges();
    http.expectOne(base + '/mine').flush(month);
    const page = fixture.componentInstance;
    page.toggle('2030-03-20');
    page.close();
    http
      .expectOne(base + '/block')
      .flush({ message: 'x', dates: ['2030-03-20'] }, { status: 409, statusText: 'Conflict' });
    expect(page.error()).toContain('2030-03-20');
    expect(page.selected()).toEqual(['2030-03-20']);
  });
});
