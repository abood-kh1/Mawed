import { Preferences } from '../preferences/preferences';
import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { Session } from '../auth/session';
import { Hall, HallsService, HallPage, HallInput } from './halls.service';
import { HallForm } from './hall-form';
import { HallImage } from './hall-image';

@Component({
  imports: [RouterLink, ReactiveFormsModule, HallForm, HallImage],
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

  ngOnInit() {
    this.load(1);
  }
  apply() {
    const values = this.filters.getRawValue();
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
    this.applied = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim()));
    this.load(1);
  }
  load(page: number) {
    this.busy.set(true);
    this.error.set('');
    this.page.set(null);
    this.halls.list(this.mine, page, this.applied).subscribe({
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
    if (hall.isActive && !confirm('Deactivate ' + hall.name + '? It will be hidden from visitors.'))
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
