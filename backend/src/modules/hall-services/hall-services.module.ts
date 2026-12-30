import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HallService } from '../../database/entities';
import { AuthModule } from '../auth/auth.module';
import { HallServicesController } from './hall-services.controller';
import { HallServiceRepository, PostgresHallServiceRepository } from './hall-services.repository';
import { HallServicesService } from './hall-services.service';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([HallService])],
  controllers: [HallServicesController],
  providers: [
    HallServicesService,
    { provide: HallServiceRepository, useClass: PostgresHallServiceRepository },
  ],
})
export class HallServicesModule {}
