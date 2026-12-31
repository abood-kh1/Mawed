import { DashboardModule } from './modules/dashboard/dashboard.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { models } from './database/documents';
import { entities } from './database/entities';
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';
import { validateEnvironment } from './config/environment';
import { postgresOptions } from './database/postgres';
import { AuthModule } from './modules/auth/auth.module';
import { AvailabilityModule } from './modules/availability/availability.module';
import { HallServicesModule } from './modules/hall-services/hall-services.module';
import { HallsModule } from './modules/halls/halls.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        ...postgresOptions(config.getOrThrow<string>('POSTGRES_URL')),
        retryAttempts: 2,
        connectTimeoutMS: 5000,
      }),
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGO_URL'),
        retryAttempts: 2,
        serverSelectionTimeoutMS: 5000,
      }),
    }),
    TypeOrmModule.forFeature(entities),
    MongooseModule.forFeature(models),
    HealthModule,
    HallsModule,
    BookingsModule,
    DashboardModule,
    HallServicesModule,
    AvailabilityModule,
    AuthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('{*path}');
  }
}
