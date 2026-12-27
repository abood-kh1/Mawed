import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureHttp } from '../src/config/http';
import { Booking, Hall, User } from '../src/database/entities';
import { postgresOptions } from '../src/database/postgres';
import { DashboardModule } from '../src/modules/dashboard/dashboard.module';

jest.setTimeout(60000);
const name = 'mawed_test_' + randomBytes(12).toString('hex');
const mongoUrl =
  'mongodb://mawed:' +
  encodeURIComponent(process.env.MONGO_PASSWORD ?? '') +
  '@127.0.0.1:27018/' +
  name +
  '?authSource=admin';
const root =
  'postgresql://mawed:' +
  encodeURIComponent(process.env.POSTGRES_PASSWORD ?? '') +
  '@127.0.0.1:5433/';
const adminDb = new DataSource({ type: 'postgres', url: root + 'postgres' });
let app: INestApplication,
  db: DataSource,
  created = false;
const owner = randomUUID(),
  other = randomUUID(),
  customer = randomUUID(),
  buyer = randomUUID(),
  admin = randomUUID();
const input = {
  name: 'Olive Hall',
  city: 'Hebron',
  address: 'West Road',
  dailyPrice: '100.25',
  capacity: 150,
};
const api = () => request(app.getHttpServer());
const token = (id: string) => 'Bearer ' + app.get(JwtService).sign({ version: 0 }, { subject: id });

beforeAll(async () => {
  await adminDb.initialize();
  await adminDb.query('CREATE DATABASE ' + name);
  created = true;
  const module = await Test.createTestingModule({
    imports: [
      MongooseModule.forRoot(mongoUrl),
      TypeOrmModule.forRoot(postgresOptions(root + name)),
      DashboardModule,
    ],
  })
    .overrideProvider(ConfigService)
    .useValue(new ConfigService({ JWT_SECRET: randomBytes(32).toString('hex') }))
    .compile();
  app = module.createNestApplication();
  configureHttp(app, []);
  await app.init();
  db = app.get(DataSource);
  await db.runMigrations();
  for (const id of [owner, other, customer, buyer, admin]) {
    await db.manager.insert(User, {
      id,
      fullName: 'Example',
      email: id + '@example.test',
      role: id === customer || id === buyer ? 'CUSTOMER' : id === admin ? 'ADMIN' : 'OWNER',
      passwordHash: randomBytes(32).toString('hex'),
    });
  }
});
afterAll(async () => {
  if (app) await app.get<Connection>(getConnectionToken()).dropDatabase();
  await app?.close();
  if (created) await adminDb.query('DROP DATABASE ' + name);
  await adminDb.destroy();
});
const get = (id: string, path = '/dashboard') =>
  api()
    .get('/api' + path)
    .set('Authorization', token(id));
beforeAll(async () => {
  for (const [i, status] of (
    ['PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED', 'PENDING', 'REJECTED'] as const
  ).entries()) {
    const hallId = randomUUID();
    await db.manager.insert(Hall, {
      ...input,
      id: hallId,
      name: i === 0 ? '=A,"Hall"' : i === 1 ? 'Hidden' : 'Garden',
      ownerId: i === 1 ? other : owner,
      isActive: i !== 2,
    });
    await db.manager.insert(Booking, {
      hallId,
      customerId: i === 1 ? buyer : customer,
      status,
      bookingDate: '2030-01-0' + (i + 1),
      guestCount: 4,
      hallPrice: '100.25',
      totalPrice: '100.25',
      servicesTotal: '0.00',
    });
  }
});
it('requires login and scopes customer data', async () => {
  await api().get('/api/dashboard').expect(401);
  const { body } = await get(buyer).expect(200);
  expect(body.totalBookings).toBe(1);
  expect(body.counts.CONFIRMED).toBe(1);
  expect(body.recent.map((b: Booking) => b.customerId)).toEqual([buyer]);
  expect(body.totalHalls).toBeUndefined();
});
it('counts only owned halls and requests', async () => {
  const { body } = await get(owner).expect(200);
  expect(body).toMatchObject({
    totalBookings: 5,
    totalHalls: 5,
    activeHalls: 4,
    counts: { PENDING: 2, CONFIRMED: 0, CANCELLED: 1, REJECTED: 2 },
  });
  expect(JSON.stringify(body)).not.toContain('Hidden');
});
it('aggregates all roles for admins', async () => {
  const { body } = await get(admin).expect(200);
  expect(body).toMatchObject({
    totalUsers: 5,
    owners: 2,
    customers: 2,
    totalHalls: 6,
    totalBookings: 6,
    counts: { PENDING: 2, CONFIRMED: 1, CANCELLED: 1, REJECTED: 2 },
  });
  expect(body.recent).toHaveLength(5);
});
const report = '/reports/bookings';
it('applies inclusive filters and ownership to JSON and CSV', async () => {
  for (const suffix of ['', '/export']) {
    await get(customer, report + suffix).expect(403);
    const result = await get(owner, report + suffix + '?from=2030-01-01&to=2030-01-02').expect(200);
    expect(result.text).not.toContain('Hidden');
    if (suffix) {
      expect(result.headers['content-type']).toContain('text/csv');
      expect(result.text).toContain('\'=A,""Hall""');
    } else expect(result.body).toHaveLength(1);
    const all = await get(admin, report + suffix + '?status=CONFIRMED').expect(200);
    expect(all.text).toContain('Hidden');
    expect(all.text).not.toContain('Garden');
  }
});
it('rejects invalid dates, statuses and scope overrides', async () => {
  for (const q of [
    'from=2030-02-30',
    'from=2030-01-02&to=2030-01-01',
    'status=OTHER',
    'ownerId=' + other,
  ])
    await get(owner, report + '?' + q).expect(400);
});
