import { IntegrationsModule } from '../integrations/integrations.module';
import { PreferencesModule } from '../preferences/preferences.module';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BookingsController } from './bookings.controller';
import { BookingsRepository } from './bookings.repository';
import { BookingsService } from './bookings.service';

@Module({
  imports: [AuthModule, PreferencesModule, IntegrationsModule],
  exports: [BookingsRepository],
  controllers: [BookingsController],
  providers: [BookingsRepository, BookingsService],
})
export class BookingsModule {}
