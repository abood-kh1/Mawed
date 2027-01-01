import { Preferences } from '../preferences/preferences';
import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable, Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { Session } from '../auth/session';
import { Hall, HallsService, HallPage, HallInput } from './halls.service';
import { HallForm } from './hall-form';
import { HallCard } from './hall-card';

@Component({
  imports: [RouterLink, ReactiveFormsModule, HallForm, HallCard],
  templateUrl: './halls.html',
  styleUrl: './halls.css',
})
export class HallsPage implements OnInit {
  p = inject(Preferences);
  readonly mine = inject(ActivatedRoute).snapshot.data['mine'] === true;
  readonly user = inject(Session).user;
  private readonly halls = inject(HallsService);
  readonly filters = inject(FormBuilder).nonNullable.group({
    search: '',
    city: '',
    minCapacity: '',
    minPrice: '',
    maxPrice: '',
    sort: 'dailyPrice',
    direction: 'ASC',
  });
  private applied: Record<string, string> = {};
  page = signal<HallPage | null>(null);
  busy = signal(false);
  error = signal('');
  notice = signal('');
  editing = signal<Hall | null>(null);
  showForm = signal(false);

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroy = inject(DestroyRef);
  private request?: Subscription;
  advanced = signal(false);
  filtered = signal(false);
  get customSort() {
    const { sort, direction } = this.filters.controls;
    return sort.value !== sort.defaultValue || direction.value !== direction.defaultValue;
  }
  ngOnInit() {
    if (this.mine) return this.load(1);
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe((params) => {
      this.filters.reset();
      for (const key of Object.keys(this.filters.controls)) {
        if (params.has(key)) this.filters.get(key)?.setValue(params.get(key));
      }
      const page = Number(params.get('page'));
      this.advanced.set(this.customSort || !!(params.get('minPrice') || params.get('maxPrice')));
      this.apply(page > 0 && Number.isInteger(page) ? page : 1, false);
    });
  }
  apply(page = 1, update = true) {
    const values = this.filters.getRawValue();
    this.filtered.set(
      !!(values.search || values.city || values.minCapacity || values.minPrice || values.maxPrice),
    );
    if (
      values.minCapacity &&
      (!/^[1-9]\d*$/.test(values.minCapacity) || Number(values.minCapacity) > 2147483647)
    ) {
      return this.error.set('Enter a positive whole number for guests.');
    }
    if (
      [values.minPrice, values.maxPrice].some(
        (v) => v && !/^(0|[1-9]\d{0,11})(\.\d{1,2})?$/.test(v),
      )
    ) {
      return this.error.set('Enter prices with up to two decimal places.');
    }
    if (values.minPrice && values.maxPrice && Number(values.minPrice) > Number(values.maxPrice)) {
      return this.error.set('Minimum price exceeds maximum');
    }
    this.applied = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));
    if (update) {
      const queryParams = { ...this.applied, page };
      if (
        this.router.serializeUrl(
          this.router.createUrlTree([], { relativeTo: this.route, queryParams }),
        ) !== this.router.url
      ) {
        void this.router.navigate([], { relativeTo: this.route, queryParams });
        return;
      }
    }
    this.load(page);
  }
  turn(page: number) {
    if (this.mine) this.load(page);
    else
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { ...this.applied, page },
      });
    window.scrollTo({ top: 0 });
  }
  load(page: number) {
    this.request?.unsubscribe();
    this.busy.set(true);
    this.error.set('');
    this.page.set(null);
    this.request = this.halls
      .list(this.mine, page, this.applied)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (result) => {
          this.page.set(result);
          this.busy.set(false);
        },
        error: (e) => this.fail(e),
      });
  }
  open(hall: Hall | null) {
    this.notice.set('');
    this.error.set('');
    this.editing.set(hall);
    this.showForm.set(true);
  }
  save(input: HallInput) {
    const hall = this.editing();
    this.change(this.halls.save(input, hall?.id), hall ? 'Hall updated.' : 'Hall added.');
  }
  toggle(hall: Hall) {
    if (
      hall.isActive &&
      !confirm(
        this.p
          .t('Deactivate {name}? It will be hidden from visitors.')
          .replace('{name}', hall.name),
      )
    )
      return;
    this.change(this.halls.toggle(hall), hall.isActive ? 'Hall deactivated.' : 'Hall reactivated.');
  }
  private change(request: Observable<Hall>, message: string) {
    if (this.busy()) return;
    this.notice.set('');
    this.error.set('');
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.showForm.set(false);
        this.notice.set(message);
        this.load(this.page()?.page ?? 1);
      },
      error: (e) => this.fail(e),
    });
  }
  private fail(e: { status: number; error?: { message?: string | string[] } }) {
    this.busy.set(false);
    const message = e.error?.message;
    this.error.set(
      e.status === 401
        ? 'Session ended. Sign in again.'
        : e.status === 403
          ? 'Owner access required.'
          : e.status === 400 && message
            ? Array.isArray(message)
              ? message.join(' ')
              : message
            : 'Could not complete the request. Please try again.',
    );
  }
}
