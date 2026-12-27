import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { User } from '../../database/entities';
import { AuthGuard, RolesGuard, Roles, CurrentUser } from '../auth/auth.guard';
import { DashboardService, ReportQuery } from './dashboard.service';

@Controller()
@ApiTags('dashboard')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}
  @Get('dashboard')
  @Header('Cache-Control', 'no-store')
  summary(@CurrentUser() user: User) {
    return this.dashboard.summary(user);
  }
  @Get('reports/bookings')
  @Roles('OWNER', 'ADMIN')
  @Header('Cache-Control', 'no-store')
  report(@CurrentUser() user: User, @Query() filters: ReportQuery) {
    return this.dashboard.report(user, filters);
  }
  @Get('reports/bookings/export')
  @Roles('OWNER', 'ADMIN')
  @Header('Cache-Control', 'no-store')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="bookings.csv"')
  async download(@CurrentUser() user: User, @Query() filters: ReportQuery) {
    return this.dashboard.csv(await this.dashboard.report(user, filters));
  }
}
