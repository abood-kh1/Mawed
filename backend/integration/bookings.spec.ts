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
import { Booking, Hall, User, BlockedDate, HallService } from '../src/database/entities';
import { postgresOptions } from '../src/database/postgres';
import { BookingsModule } from '../src/modules/bookings/bookings.module';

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
const path = '/api/bookings';
const config = new ConfigService({
  JWT_SECRET: randomBytes(32).toString('hex'),
  RESEND_API_KEY: '',
  RESEND_FROM: '',
  GEOAPIFY_API_KEY: '',
});

beforeAll(async () => {
  await adminDb.initialize();
  await adminDb.query('CREATE DATABASE ' + name);
  created = true;
  const module = await Test.createTestingModule({
    imports: [
      MongooseModule.forRoot(mongoUrl),
      TypeOrmModule.forRoot(postgresOptions(root + name)),
      BookingsModule,
    ],
  })
    .overrideProvider(ConfigService)
    .useValue(config)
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
it('persists private preferences and rejects injected identities', async () => {
  const url = '/api/preferences';
  await api().get(url).expect(401);
  const prefs = { theme: 'dark', language: 'en', emailNotifications: false };
  await api().patch(url).set(auth(customer)).send(prefs).expect(200);
  await api().get(url).set(auth(customer)).expect(200, prefs);
  await api()
    .get(url)
    .set(auth(buyer))
    .expect(200, { theme: 'light', language: 'ar', emailNotifications: true });
  for (const data of [
    { userId: buyer },
    { theme: null },
    { language: 'xx' },
    { emailNotifications: 'false' },
    {},
  ])
    await api().patch(url).set(auth(customer)).send(data).expect(400);
});
it('notifies both decisions and isolates read actions', async () => {
  const url = '/api/notifications';
  const mongo = app.get<Connection>(getConnectionToken());
  await mongo.collection('notifications').deleteMany({});
  const create = async (user: typeof customer) => (await post(body, user).expect(201)).body.id;
  const id = await create(customer);
  await create(buyer);
  await change(await create(customer), 'reject').expect(200);
  await change(id, 'confirm').expect(200);
  await change(id, 'reject').expect(409);
  const list = async (user: string) => (await api().get(url).set(auth(user)).expect(200)).body;
  const mine = await list(customer);
  expect(mine.unreadCount).toBe(2);
  expect(mine.items.map((n: { type: string }) => n.type).sort()).toEqual([
    'BOOKING_CONFIRMED',
    'BOOKING_REJECTED',
  ]);
  const rival = await list(buyer);
  expect(rival.items[0].type).toBe('BOOKING_REJECTED');
  const read = url + '/' + mine.items[0]._id + '/read';
  await api().patch(read).set(auth(buyer)).expect(404);
  await api().patch(read).set(auth(customer)).expect(200);
  expect((await list(customer)).unreadCount).toBe(1);
  await api()
    .patch(url + '/read-all')
    .set(auth(customer))
    .expect(200);
  expect((await list(customer)).unreadCount).toBe(0);
  expect((await list(buyer)).unreadCount).toBe(1);
});
it('keeps a confirmed booking when notification delivery fails', async () => {
  const { PreferencesService } = await import('../src/modules/preferences/preferences.service');
  const { id } = (await post(body).expect(201)).body;
  jest.spyOn(app.get(PreferencesService), 'notify').mockRejectedValueOnce(new Error('offline'));
  await change(id, 'confirm').expect(200);
  expect((await db.manager.findOneByOrFail(Booking, { id })).status).toBe('CONFIRMED');
});

describe('external services', () => {
  const url = '/api/integrations/geocode';
  const search = (q: string) => api().get(url).query({ q }).set(auth(owner));
  const prefs = (id: string, language: string, emailNotifications = true) =>
    api()
      .patch('/api/preferences')
      .set(auth(id))
      .send({ language, emailNotifications })
      .expect(200);
  beforeEach(() => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new Error('Unexpected provider call'));
    jest
      .spyOn(config, 'get')
      .mockImplementation((key) => (key === 'RESEND_FROM' ? 'sender@example.test' : 'test-key'));
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
  it('restricts geocoding and validates queries before calling Geoapify', async () => {
    await api().get(url).expect(401);
    for (const id of [customer, admin])
      await api().get(url).query({ q: 'Hebron' }).set(auth(id)).expect(403);
    for (const q of [' ', 'a', '12', 'a'.repeat(201)]) await search(q).expect(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('normalizes coordinates and handles no matches', async () => {
    const mock = jest.mocked(fetch);
    mock.mockResolvedValueOnce(
      Response.json({
        results: [{ city: 'Hebron', formatted: 'Hebron, Palestine', lat: 31.5, lon: 35.1 }],
      }),
    );
    await search(' الخليل ').expect(200, [
      { name: 'Hebron', formattedAddress: 'Hebron, Palestine', latitude: 31.5, longitude: 35.1 },
    ]);
    expect(new URL(String(mock.mock.calls[0][0])).searchParams.get('text')).toBe('الخليل');
    mock.mockResolvedValueOnce(Response.json({ results: [] }));
    await search('Unknown').expect(200, []);
  });
  it('handles missing setup, invalid data, timeouts and provider errors', async () => {
    jest.mocked(config.get).mockReturnValueOnce('');
    await search('Hebron').expect(503);
    jest.mocked(fetch).mockResolvedValueOnce(Response.json({ results: [{ lat: 92 }] }));
    await search('Hebron').expect(502);
    jest.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 429 }));
    await search('Hebron').expect(502);
    jest.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(AbortSignal.abort());
    await search('Hebron').expect(504);
  });
  it('emails the confirmed customer and rejected rival after commit, only once', async () => {
    await prefs(customer, 'en');
    await prefs(buyer, 'ar');
    const win = (await post(body).expect(201)).body.id;
    const lose = (await post(body, buyer).expect(201)).body.id;
    const observed: string[] = [];
    jest.mocked(fetch).mockImplementation(async (_, init) => {
      const headers = new Headers(init?.headers);
      const id = headers.get('Idempotency-Key')!.split('/')[1];
      const row = await db.manager.findOneByOrFail(Booking, { id });
      observed.push(id + row.status);
      return Response.json({ id: 'accepted' });
    });
    await change(win, 'confirm').expect(200);
    await change(win, 'confirm').expect(409);
    expect(observed.sort()).toEqual([win + 'CONFIRMED', lose + 'REJECTED'].sort());
    const messages = jest.mocked(fetch).mock.calls.map(([url, init]) => {
      expect(url).toBe('https://api.resend.com/emails');
      return JSON.parse(String(init?.body));
    });
    expect(messages).toContainEqual(
      expect.objectContaining({
        to: [customer + '@example.test'],
        text: 'Booking confirmed\nOlive Hall\n2099-03-10',
      }),
    );
    expect(messages).toContainEqual(
      expect.objectContaining({
        to: [buyer + '@example.test'],
        text: 'تم رفض الحجز\nOlive Hall\n2099-03-10',
      }),
    );
  });
  it('honors opt-out and keeps rejection and in-app notice after email failure', async () => {
    await prefs(customer, 'en', false);
    await change((await post(body)).body.id, 'reject').expect(200);
    expect(fetch).not.toHaveBeenCalled();
    await prefs(customer, 'en');
    const id = (await post(body)).body.id;
    jest.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 500 }));
    await change(id, 'reject').expect(200);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(jest.mocked(fetch).mock.calls[0][1]?.body)).text).toContain(
      'Booking rejected',
    );
    expect((await db.manager.findOneByOrFail(Booking, { id })).status).toBe('REJECTED');
    const inbox = await api().get('/api/notifications').set(auth(customer)).expect(200);
    expect(
      inbox.body.items.some((n: { data: { bookingId: string } }) => n.data.bookingId === id),
    ).toBe(true);
  });
});
