import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length, Matches } from 'class-validator';
import { AuthGuard, Roles, RolesGuard } from '../auth/auth.guard';
import { IntegrationsService } from './integrations.service';

class LocationQuery {
  @ApiProperty({ example: 'Hebron' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 200)
  @Matches(/\p{L}/u)
  @Matches(/^[^\x00-\x1f\x7f]+$/)
  q!: string;
}
@ApiTags('integrations')
@ApiBearerAuth()
@Controller('integrations')
@UseGuards(AuthGuard, RolesGuard)
export class IntegrationsController {
  constructor(private readonly service: IntegrationsService) {}
  @Get('geocode')
  @Roles('OWNER')
  @Header('Cache-Control', 'no-store')
  search(@Query() query: LocationQuery) {
    return this.service.geocode(query.q);
  }
}
