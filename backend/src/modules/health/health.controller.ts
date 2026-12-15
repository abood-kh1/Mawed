import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';

@Controller('health')
export class HealthController {
  @Get()
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['status', 'service'],
      properties: {
        status: { type: 'string', example: 'ok' },
        service: { type: 'string', example: 'mawed-backend' },
      },
    },
  })
  health() {
    return { status: 'ok', service: 'mawed-backend' };
  }
}
