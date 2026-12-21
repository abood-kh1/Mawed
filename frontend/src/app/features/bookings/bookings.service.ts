import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

interface BookingInput {
  hallId: string;
  bookingDate: string;
  guestCount: number;
  serviceIds: string[];
}
interface Price {
  services: { serviceName: string; quantity: number; subtotal: string }[];
  hallPrice: string;
  servicesTotal: string;
  totalPrice: string;
}
export interface Quote extends Price {
  options: { id: string; name: string; price: string; pricingType: 'FIXED' | 'PER_GUEST' }[];
}
export interface BookingDetails extends Price {
  id: string;
}
export interface Booking {
  id: string;
  bookingDate: string;
  guestCount: number;
  status: string;
  totalPrice: string;
  hall: { name: string };
  customer: { fullName: string };
}
export interface BookingPage {
  items: Booking[];
  page: number;
  totalPages: number;
  total: number;
}
export type Action = 'confirm' | 'reject' | 'cancel';
export function bookingError(error: HttpErrorResponse) {
  if (error.status === 401) return 'Please sign in again.';
  const message = error.error?.message;
  return typeof message === 'string'
    ? message
    : 'Could not complete the request. Please try again.';
}
@Injectable({ providedIn: 'root' })
export class BookingsService {
  private url = environment.apiBaseUrl + '/bookings';
  constructor(private http: HttpClient) {}
  quote(input: BookingInput) {
    return this.http.post<Quote>(this.url + '/quote', input);
  }
  create(input: BookingInput) {
    return this.http.post(this.url, input);
  }
  detail(id: string) {
    return this.http.get<BookingDetails>(this.url + '/' + id);
  }
  list(page: number, filters: Record<string, string>) {
    const params: Record<string, string> = { page: String(page), limit: '6' };
    for (const [key, value] of Object.entries(filters))
      if (value.trim()) params[key] = value.trim();
    return this.http.get<BookingPage>(this.url, { params });
  }
  change(id: string, action: Action) {
    return this.http.patch(this.url + '/' + id + '/' + action, {});
  }
}
