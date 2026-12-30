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
  Query,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { User } from '../../database/entities';
import { AuthGuard, CurrentUser, Roles, RolesGuard } from '../auth/auth.guard';
import { CreateHallDto, EditHallDto, HallQuery } from './dto';
import { hallPhoto, HallUpload, Photo } from './hall-photo';
import { HallsService } from './halls.service';

const OwnerOnly = () =>
  applyDecorators(UseGuards(AuthGuard, RolesGuard), Roles('OWNER'), ApiBearerAuth());

@ApiTags('halls')
@Controller('halls')
export class HallsController {
  constructor(private readonly halls: HallsService) {}
  @Get()
  list(@Query() query: HallQuery) {
    return this.halls.list(query);
  }
  @Get('mine')
  @Header('Cache-Control', 'no-store')
  @OwnerOnly()
  mine(@CurrentUser() user: User, @Query() query: HallQuery) {
    return this.halls.list(query, user.id);
  }
  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.halls.detail(id);
  }
  @Post()
  @OwnerOnly()
  @ApiConsumes('application/json', 'multipart/form-data')
  @HallUpload()
  async create(
    @CurrentUser() user: User,
    @Body() input: CreateHallDto,
    @UploadedFile() photo?: Photo,
  ) {
    if (photo) input.imageUrl = await hallPhoto(photo);
    return this.halls.create(user.id, input);
  }
  @Patch(':id')
  @OwnerOnly()
  @ApiConsumes('application/json', 'multipart/form-data')
  @HallUpload()
  async edit(
    @CurrentUser() user: User,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: EditHallDto,
    @UploadedFile() photo?: Photo,
  ) {
    if (photo) input.imageUrl = await hallPhoto(photo);
    return this.halls.edit(user.id, id, input);
  }
  @Delete(':id')
  @OwnerOnly()
  deactivate(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string) {
    return this.halls.edit(user.id, id, { isActive: false });
  }
}
