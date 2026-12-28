import {
  BadGatewayException,
  GatewayTimeoutException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Booking } from '../../database/entities';
import { UserRepository } from '../auth/users.repository';
import { PreferencesService } from '../preferences/preferences.service';

interface Place {
  name?: string;
  city?: string;
  formatted: string;
  lat: number;
  lon: number;
}
@Injectable()
export class IntegrationsService {
  private readonly logger = new Logger(IntegrationsService.name);
  constructor(
    private readonly config: ConfigService,
    @Inject(UserRepository) private readonly users: UserRepository,
    private readonly preferences: PreferencesService,
  ) {}

  async geocode(query: string) {
    const key = this.config.get<string>('GEOAPIFY_API_KEY')?.trim();
    if (!key) throw new ServiceUnavailableException('Location search is not configured');
    const url = new URL('https://api.geoapify.com/v1/geocode/search');
    url.search = new URLSearchParams({
      text: query,
      format: 'json',
      limit: '5',
      apiKey: key,
    }).toString();
    const signal = AbortSignal.timeout(5000);
    try {
      const response = await fetch(url, { signal, redirect: 'error' });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data.results)) throw new Error();
      return data.results.slice(0, 5).map((place: Place) => {
        const { formatted, lat, lon } = place;
        if (
          typeof formatted !== 'string' ||
          !formatted.trim() ||
          !Number.isFinite(lat) ||
          Math.abs(lat) > 90 ||
          !Number.isFinite(lon) ||
          Math.abs(lon) > 180
        )
          throw new Error();
        const name = place.name || place.city;
        return {
          name: typeof name === 'string' ? name : formatted,
          formattedAddress: formatted,
          latitude: lat,
          longitude: lon,
        };
      });
    } catch {
      this.logger.warn('Geoapify search failed');
      if (signal.aborted) throw new GatewayTimeoutException('Location search timed out');
      throw new BadGatewayException('Location search unavailable');
    }
  }

  async sendDecision(booking: Booking, hallName: string) {
    const key = this.config.get<string>('RESEND_API_KEY')?.trim();
    const from = this.config.get<string>('RESEND_FROM')?.trim();
    if (!key || !from || !['CONFIRMED', 'REJECTED'].includes(booking.status)) return;
    try {
      const prefs = await this.preferences.get(booking.customerId);
      if (!prefs?.emailNotifications) return;
      const customer = await this.users.findById(booking.customerId);
      if (!customer) return;
      const confirmed = booking.status === 'CONFIRMED';
      const subject =
        prefs.language === 'ar'
          ? confirmed
            ? 'تم تأكيد الحجز'
            : 'تم رفض الحجز'
          : confirmed
            ? 'Booking confirmed'
            : 'Booking rejected';
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: 'Bearer ' + key,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'mawed/' + booking.id + '/' + booking.status,
        },
        body: JSON.stringify({
          from,
          to: [customer.email],
          subject: 'Mawed | ' + subject,
          text: [subject, hallName, booking.bookingDate].join('\n'),
        }),
      });
      if (!response.ok || !(await response.json()).id) throw new Error();
      return true;
    } catch {
      this.logger.warn('Booking email failed for ' + booking.id);
      return false;
    }
  }
}
