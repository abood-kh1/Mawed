import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface LocationResult {
  name: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
}
export interface HallInput {
  name: string;
  city: string;
  address: string;
  description: string | null;
  imageUrl: string | null;
  capacity: number;
  dailyPrice: string;
  latitude: number | null;
  longitude: number | null;
}
export interface Hall extends HallInput {
  id: string;
  isActive: boolean;
}
export interface HallPage {
  items: Hall[];
  page: number;
  total: number;
  totalPages: number;
}

@Injectable({ providedIn: 'root' })
export class HallsService {
  private readonly url = environment.apiBaseUrl + '/halls';
  constructor(private readonly http: HttpClient) {}
  list(mine: boolean, page: number, filters: Record<string, string>) {
    return this.http.get<HallPage>(this.url + (mine ? '/mine' : ''), {
      params: { page, ...filters },
    });
  }
  geocode(q: string) {
    return this.http.get<LocationResult[]>(environment.apiBaseUrl + '/integrations/geocode', {
      params: { q },
    });
  }
  detail(id: string) {
    return this.http.get<Hall>(this.url + '/' + encodeURIComponent(id));
  }
  save(input: HallInput, id?: string) {
    return id
      ? this.http.patch<Hall>(this.url + '/' + id, input)
      : this.http.post<Hall>(this.url, input);
  }
  toggle(hall: Hall) {
    const url = this.url + '/' + hall.id;
    return hall.isActive
      ? this.http.delete<Hall>(url)
      : this.http.patch<Hall>(url, { isActive: true });
  }
}
