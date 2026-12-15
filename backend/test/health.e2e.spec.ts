import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureHttp } from '../src/config/http';
import { HealthModule } from '../src/modules/health/health.module';

describe('health API', () => {
  let app: INestApplication;
  const origin = 'http://localhost:4200';

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [HealthModule] }).compile();
    app = module.createNestApplication();
    configureHttp(app, [origin]);
    await app.init();
  });

  afterAll(() => app.close());

  it('returns only the public fields for an allowed origin', () =>
    request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', origin)
      .expect('Access-Control-Allow-Origin', origin)
      .expect(200, { status: 'ok', service: 'mawed-backend' }));

  it('withholds CORS permission for other origins', async () => {
    const result = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'https://other.example')
      .expect(200);
    expect(result.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('uses the Nest error envelope outside the API prefix', () =>
    request(app.getHttpServer())
      .get('/health')
      .expect(404)
      .expect(({ body }) => expect(body).toMatchObject({ statusCode: 404, error: 'Not Found' })));
});
