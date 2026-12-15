import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class HealthService {
  constructor(private readonly http: HttpClient) {}

  check() {
    return this.http.get<{ status: string; service: string }>(environment.apiBaseUrl + '/health', {
      timeout: 5000,
    });
  }
}
