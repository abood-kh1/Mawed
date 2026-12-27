import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, isMongoId, ValidateIf } from 'class-validator';
import { User } from '../../database/entities';
import { AuthGuard, CurrentUser } from '../auth/auth.guard';
import { PreferencesService } from './preferences.service';

export class SettingsDto {
  @ApiPropertyOptional() @ValidateIf((_, v) => v !== undefined) @IsIn(['light', 'dark']) theme?:
    'light' | 'dark';
  @ApiPropertyOptional() @ValidateIf((_, v) => v !== undefined) @IsIn(['ar', 'en']) language?:
    'ar' | 'en';
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  emailNotifications?: boolean;
}
@Controller()
@ApiBearerAuth()
@UseGuards(AuthGuard)
export class PreferencesController {
  constructor(private readonly service: PreferencesService) {}
  @Get('preferences')
  @Header('Cache-Control', 'no-store')
  get(@CurrentUser() user: User) {
    return this.service.get(user.id);
  }
  @Patch('preferences')
  save(@CurrentUser() user: User, @Body() input: SettingsDto) {
    if (Object.values(input).every((v) => v === undefined))
      throw new BadRequestException('Provide at least one preference');
    return this.service.get(user.id, input);
  }
  @Get('notifications')
  @Header('Cache-Control', 'no-store')
  list(@CurrentUser() user: User) {
    return this.service.list(user.id);
  }
  @Patch('notifications/read-all')
  all(@CurrentUser() user: User) {
    return this.service.readAll(user.id);
  }
  @Patch('notifications/:id/read')
  read(@CurrentUser() user: User, @Param('id') id: string) {
    if (!isMongoId(id)) throw new BadRequestException('Invalid notification ID');
    return this.service.read(user.id, id);
  }
}
