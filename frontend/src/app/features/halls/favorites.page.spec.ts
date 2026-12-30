import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Favorites } from './favorites';
import { FavoritesPage } from './favorites.page';

describe('Favorite halls', () => {
  const ids = signal<string[]>([]);
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Favorites, useValue: { ids } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function open(...saved: string[]) {
    ids.set(saved);
    const fixture = TestBed.createComponent(FavoritesPage);
    fixture.detectChanges();
    return fixture;
  }

  function hall(id: string) {
    return http.expectOne((req) => req.url.endsWith('/halls/' + id));
  }

  it('shows the empty message when nothing is saved', () => {
    const page = open().nativeElement;
    expect(page.querySelector('.empty')).toBeTruthy();
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('offers a retry instead of an empty list when loading fails', () => {
    const fixture = open('one');
    hall('one').flush({}, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    const page = fixture.nativeElement;
    expect(page.querySelector('.empty')).toBeNull();
    expect(page.querySelector('[role=alert]')).toBeTruthy();
    page.querySelector('button').click();
    hall('one').flush({ id: 'one', name: 'Olive Hall' });
    fixture.detectChanges();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(page.textContent).toContain('Olive Hall');
  });

  it('retries only missing halls and keeps the saved order', () => {
    const fixture = open('one', 'two');
    hall('one').flush({}, { status: 503, statusText: 'Unavailable' });
    hall('two').flush({ id: 'two', name: 'Cedar Hall' });
    fixture.detectChanges();
    fixture.componentInstance.load();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Cedar Hall');
    hall('one').flush({ id: 'one', name: 'Olive Hall' });
    expect(fixture.componentInstance.visible().map((item) => item.id)).toEqual(['one', 'two']);
  });
});
