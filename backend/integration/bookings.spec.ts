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
import { Booking, Hall, User, BlockedDate, HallService } from '../src/database/entities';
import { postgresOptions } from '../src/database/postgres';
import { BookingsModule } from '../src/modules/bookings/bookings.module';

jest.setTimeout(60000);
const name = 'mawed_test_' + randomBytes(12).toString('hex');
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
const path = '/api/bookings';

beforeAll(async () => {
  await adminDb.initialize();
  await adminDb.query('CREATE DATABASE ' + name);
  created = true;
  const module = await Test.createTestingModule({
    imports: [TypeOrmModule.forRoot(postgresOptions(root + name)), BookingsModule],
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
  await app?.close();
  if (created) await adminDb.query('DROP DATABASE ' + name);
  await adminDb.destroy();
});
const hallId = randomUUID(),
  fixed = randomUUID(),
  per = randomUUID();
const body = { hallId, bookingDate: '2099-03-10', guestCount: 3 };
const auth = (id: string) => ({ Authorization: token(id) });
const post = (data: object, user = customer) => api().post(path).set(auth(user)).send(data);
const change = (id: string, action: string, user: string = owner) =>
  api()
    .patch(path + '/' + id + '/' + action)
    .set(auth(user));
const get = (url: string, user: string) =>
  api()
    .get(path + url)
    .set(auth(user));

beforeEach(async () => {
  await db.query('TRUNCATE halls CASCADE');
  await db.manager.insert(Hall, { ...input, id: hallId, ownerId: owner });
  await db.manager.insert(HallService, [
    { id: fixed, hallId, name: 'Lights', pricingType: 'FIXED', price: '0.10' },
    { id: per, hallId, name: 'Meal', pricingType: 'PER_GUEST', price: '2.03' },
  ]);
});
it('quotes in exact cents and preserves snapshots after edits', async () => {
  const data = { ...body, serviceIds: [fixed, per] };
  const quote = await api()
    .post(path + '/quote')
    .set(auth(customer))
    .send(data)
    .expect(200);
  expect(quote.body).toMatchObject({
    hallPrice: '100.25',
    servicesTotal: '6.19',
    totalPrice: '106.44',
  });
  expect(await db.manager.count(Booking)).toBe(0);
  const result = await post(data).expect(201);
  expect(result.body).toMatchObject({
    customerId: customer,
    status: 'PENDING',
    totalPrice: '106.44',
  });
  await db.manager.update(HallService, per, { price: '9.00', name: 'Different' });
  const detail = await get('/' + result.body.id, customer).expect(200);
  expect(detail.body.services).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        serviceName: 'Meal',
        quantity: 3,
        unitPrice: '2.03',
        subtotal: '6.09',
      }),
      expect.objectContaining({ serviceName: 'Lights', quantity: 1, subtotal: '0.10' }),
    ]),
  );
});
it('rejects invalid fields, overflow, unrelated and inactive services', async () => {
  const foreign = randomUUID(),
    disabled = randomUUID(),
    expensive = randomUUID(),
    second = randomUUID();
  await db.manager.insert(Hall, { ...input, id: second, ownerId: other });
  for (const id of [foreign, disabled, expensive])
    await db.manager.insert(HallService, {
      id,
      hallId: id === foreign ? second : hallId,
      isActive: id !== disabled,
      name: 'Extra',
      pricingType: 'PER_GUEST',
      price: '999999999999.99',
    });
  for (const fields of [
    { totalPrice: '0' },
    { customerId: other },
    { status: 'CONFIRMED' },
    { guestCount: 0 },
    { guestCount: 151 },
    { guestCount: 1.5 },
    { bookingDate: '2000-01-01' },
    { bookingDate: '2099-02-29' },
    { bookingDate: body.bookingDate + 'T00:00:00Z' },
  ])
    await post({ ...body, ...fields }).expect(400);
  for (const serviceIds of [[fixed, fixed], [disabled], [foreign], [randomUUID()], [expensive]])
    await post({ ...body, serviceIds }).expect(400);
});
it('scopes reads and allows only the customer to cancel a pending request', async () => {
  await api().get(path).expect(401);
  for (const role of [owner, admin]) await post(body, role).expect(403);
  const { id } = (await post(body, buyer).expect(201)).body;
  for (const user of [other, customer]) await get('/' + id, user).expect(404);
  for (const user of [owner, admin, buyer]) await get('/' + id, user).expect(200);
  for (const user of [admin, other, customer]) await change(id, 'confirm', user).expect(403);
  await change(id, 'reject', other).expect(403);
  for (const user of [admin, owner, customer]) await change(id, 'cancel', user).expect(403);
  expect((await change(id, 'cancel', buyer).expect(200)).body.status).toBe('CANCELLED');
  await change(id, 'confirm').expect(409);
  await change(id, 'cancel', buyer).expect(409);
});
it('filters, sorts and pages within the visible set', async () => {
  await post(body).expect(201);
  const { id } = (await post({ ...body, bookingDate: '2099-05-01' }, buyer).expect(201)).body;
  await change(id, 'cancel', buyer).expect(200);
  for (const [user, total] of [
    [owner, 2],
    [other, 0],
    [buyer, 1],
    [customer, 1],
    [admin, 2],
  ] as const) {
    const page = await get('?search=oLiVe&limit=1&sort=bookingDate&direction=ASC', user).expect(
      200,
    );
    expect(page.body.total).toBe(total);
    expect(page.body.items.length).toBe(Math.min(1, total));
  }
  const second = await get('?page=2&limit=1&sort=bookingDate&direction=ASC', admin).expect(200);
  expect(second.body.items[0].status).toBe('CANCELLED');
  expect((await get('?status=PENDING', admin)).body.total).toBe(1);
  await get('?sort=other', admin).expect(400);
});
it('rechecks blocked days, capacity and hall status on confirmation', async () => {
  const { id } = (await post(body).expect(201)).body;
  await db.manager.insert(BlockedDate, { hallId, blockedDate: body.bookingDate });
  await post(body).expect(409);
  await change(id, 'confirm').expect(409);
  await db.manager.update(Hall, hallId, { isActive: false });
  await post(body).expect(409);
  await change(id, 'confirm').expect(409);
  await db.manager.update(Hall, hallId, { isActive: true, capacity: 2 });
  await change(id, 'confirm').expect(400);
  expect((await change(id, 'reject').expect(200)).body.status).toBe('REJECTED');
  await change(id, 'confirm').expect(409);
});
it('serializes competing confirmations and rejects only same-day rivals', async () => {
  await post({ ...body, bookingDate: '2099-08-31' }).expect(201);
  const ids = await Promise.all(
    [buyer, customer, buyer].map(async (user) => (await post(body, user).expect(201)).body.id),
  );
  const results = await Promise.all(ids.slice(0, 2).map((id) => change(id, 'confirm')));
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  const rows = await db.manager.findBy(Booking, { hallId, bookingDate: body.bookingDate });
  expect(rows.map((b) => b.status).sort()).toEqual(['CONFIRMED', 'REJECTED', 'REJECTED']);
  const winner = rows.find((b) => b.status === 'CONFIRMED')!;
  await change(winner.id, 'cancel', winner.customerId).expect(409);
  await change(winner.id, 'reject').expect(409);
  await post(body).expect(409);
  expect(await db.manager.countBy(Booking, { hallId, status: 'PENDING' })).toBe(1);
});
