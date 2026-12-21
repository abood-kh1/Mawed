import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { User } from '../../database/entities';
import { AuthGuard, CurrentUser, Roles, RolesGuard } from '../auth/auth.guard';
import { BookingInput, BookingQuery } from './dto';
import { BookingsService } from './bookings.service';

@ApiTags('bookings')
@ApiBearerAuth()
@UseGuards(AuthGuard, RolesGuard)
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  list(@CurrentUser() user: User, @Query() query: BookingQuery) {
    return this.bookings.list(user, query);
  }
  @Post('quote')
  @HttpCode(200)
  @Roles('CUSTOMER')
  quote(@Body() input: BookingInput) {
    return this.bookings.quote(input);
  }
  @Post()
  @Roles('CUSTOMER')
  create(@CurrentUser() user: User, @Body() input: BookingInput) {
    return this.bookings.create(user.id, input);
  }
  @Get(':id')
  @Header('Cache-Control', 'no-store')
  detail(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.detail(user, id);
  }
  @Patch(':id/confirm')
  @Roles('OWNER')
  confirm(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.change(user, id, 'CONFIRMED');
  }
  @Patch(':id/reject')
  @Roles('OWNER')
  reject(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.change(user, id, 'REJECTED');
  }
  @Patch(':id/cancel')
  @Roles('CUSTOMER')
  cancel(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.change(user, id, 'CANCELLED');
  }
}
