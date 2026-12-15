import { INestApplication, ValidationPipe } from '@nestjs/common';

export function configureHttp(app: INestApplication, origins: string[]) {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: origins });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
