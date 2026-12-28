import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export type PricingType = 'FIXED' | 'PER_GUEST';
export interface HallServiceInput {
  name: string;
  description: string | null;
  price: string;
  pricingType: PricingType;
}
export interface HallServiceItem extends HallServiceInput {
  id: string;
  isActive: boolean;
}
export interface OwnedServices {
  hall: { id: string; name: string; isActive: boolean };
  items: HallServiceItem[];
}

export function priceLabel(service: HallServiceInput) {
  return service.price + ' ILS ' + (service.pricingType === 'FIXED' ? 'fixed' : 'per guest');
}

@Injectable({ providedIn: 'root' })
export class HallServicesApi {
  private readonly base = environment.apiBaseUrl;
  constructor(private readonly http: HttpClient) {}
  active(hallId: string) {
    return this.http.get<HallServiceItem[]>(this.hallUrl(hallId));
  }
  mine(hallId: string) {
    return this.http.get<OwnedServices>(this.hallUrl(hallId) + '/mine');
  }
  save(hallId: string, input: HallServiceInput, id?: string) {
    return id
      ? this.http.patch<HallServiceItem>(this.url(id), input)
      : this.http.post<HallServiceItem>(this.hallUrl(hallId), input);
  }
  toggle(service: HallServiceItem) {
    return service.isActive
      ? this.http.delete<HallServiceItem>(this.url(service.id))
      : this.http.patch<HallServiceItem>(this.url(service.id), { isActive: true });
  }
  private hallUrl(hallId: string) {
    return this.base + '/halls/' + encodeURIComponent(hallId) + '/services';
  }
  private url(id: string) {
    return this.base + '/services/' + encodeURIComponent(id);
  }
}
