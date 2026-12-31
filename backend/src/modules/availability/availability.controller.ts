import {
  applyDecorators,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { User } from '../../database/entities';
import { AuthGuard, CurrentUser, Roles, RolesGuard } from '../auth/auth.guard';
import { AvailabilityService } from './availability.service';
import { BlockDatesDto, MonthQuery, UnblockDatesDto } from './dto';

const OwnerOnly = () =>
  applyDecorators(UseGuards(AuthGuard, RolesGuard), Roles('OWNER'), ApiBearerAuth());

@ApiTags('availability')
@Controller('halls/:hallId/availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}
  @Get()
  month(@Param('hallId', ParseUUIDPipe) hallId: string, @Query() { month }: MonthQuery) {
    return this.availability.publicMonth(hallId, month);
  }
  @Get('mine')
  @Header('Cache-Control', 'no-store')
  @OwnerOnly()
  mine(
    @CurrentUser() user: User,
    @Param('hallId', ParseUUIDPipe) hallId: string,
    @Query() { month }: MonthQuery,
  ) {
    return this.availability.ownerMonth(user, hallId, month);
  }
  @Post('block')
  @HttpCode(200)
  @OwnerOnly()
  block(
    @CurrentUser() user: User,
    @Param('hallId', ParseUUIDPipe) hallId: string,
    @Body() { dates, reason }: BlockDatesDto,
  ) {
    return this.availability.block(user, hallId, dates, reason);
  }
  @Post('unblock')
  @HttpCode(200)
  @OwnerOnly()
  unblock(
    @CurrentUser() user: User,
    @Param('hallId', ParseUUIDPipe) hallId: string,
    @Body() { dates }: UnblockDatesDto,
  ) {
    return this.availability.unblock(user, hallId, dates);
  }
}
