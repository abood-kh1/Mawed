import {
  applyDecorators,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { User } from '../../database/entities';
import { AuthGuard, CurrentUser, Roles, RolesGuard } from '../auth/auth.guard';
import { CreateHallServiceDto, EditHallServiceDto } from './dto';
import { HallServicesService } from './hall-services.service';

const OwnerOnly = () =>
  applyDecorators(UseGuards(AuthGuard, RolesGuard), Roles('OWNER'), ApiBearerAuth());

@ApiTags('hall services')
@Controller()
export class HallServicesController {
  constructor(private readonly services: HallServicesService) {}
  @Get('halls/:hallId/services')
  list(@Param('hallId', ParseUUIDPipe) hallId: string) {
    return this.services.listPublic(hallId);
  }
  @Get('halls/:hallId/services/mine')
  @Header('Cache-Control', 'no-store')
  @OwnerOnly()
  mine(@CurrentUser() user: User, @Param('hallId', ParseUUIDPipe) hallId: string) {
    return this.services.listMine(user.id, hallId);
  }
  @Post('halls/:hallId/services')
  @OwnerOnly()
  create(
    @CurrentUser() user: User,
    @Param('hallId', ParseUUIDPipe) hallId: string,
    @Body() input: CreateHallServiceDto,
  ) {
    return this.services.create(user.id, hallId, input);
  }
  @Patch('services/:id')
  @OwnerOnly()
  edit(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: EditHallServiceDto,
  ) {
    return this.services.edit(user.id, id, input);
  }
  @Delete('services/:id')
  @OwnerOnly()
  deactivate(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.services.edit(user.id, id, { isActive: false });
  }
}
