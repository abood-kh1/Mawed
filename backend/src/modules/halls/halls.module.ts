import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Hall } from '../../database/entities';
import { AuthModule } from '../auth/auth.module';
import { HallsController } from './halls.controller';
import { HallsService } from './halls.service';
import { HallRepository, PostgresHallRepository } from './halls.repository';

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Hall])],
  controllers: [HallsController],
  providers: [HallsService, { provide: HallRepository, useClass: PostgresHallRepository }],
})
export class HallsModule {}
