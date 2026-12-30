import { AccessController, AccessService } from './access';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../database/entities';
import { AuthController, UsersController } from './auth.controller';
import { AuthGuard, RolesGuard } from './auth.guard';
import { AuthService, TOKEN_AUDIENCE, TOKEN_ISSUER, TOKEN_TTL_SECONDS } from './auth.service';
import { PasswordService } from './passwords';
import { PostgresUserRepository, UserRepository } from './users.repository';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([User]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: Buffer.from(config.getOrThrow<string>('JWT_SECRET'), 'hex'),
        signOptions: {
          algorithm: 'HS256', issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE,
          expiresIn: TOKEN_TTL_SECONDS,
        },
      }),
    }),
  ],
  controllers: [AuthController, UsersController, AccessController],
  providers: [AccessService, AuthService, AuthGuard, RolesGuard, PasswordService,
    { provide: UserRepository, useClass: PostgresUserRepository }],
  exports: [AuthGuard, RolesGuard, JwtModule, UserRepository],
})
export class AuthModule {}
