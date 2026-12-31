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
import { BlockedDate, Booking, Hall, User } from '../src/database/entities';
import { lockHall } from '../src/database/lock-hall';
import { postgresOptions } from '../src/database/postgres';
import { AvailabilityModule } from '../src/modules/availability/availability.module';
import { today } from '../src/modules/availability/dates';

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
  admin = randomUUID();
const api = () => request(app.getHttpServer());
const token = (id: string) => 'Bearer ' + app.get(JwtService).sign({ version: 0 }, { subject: id });
const base = (hallId: string) => '/api/halls/' + hallId + '/availability';

function addDays(date: string, n: number) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const now = today();
const day = (n: number) => addDays(now, n);

beforeAll(async () => {
  await adminDb.initialize();
  await adminDb.query('CREATE DATABASE ' + name);
  created = true;
  const module = await Test.createTestingModule({
    imports: [TypeOrmModule.forRoot(postgresOptions(root + name)), AvailabilityModule],
  })
    .overrideProvider(ConfigService)
    .useValue(new ConfigService({ JWT_SECRET: randomBytes(32).toString('hex') }))
    .compile();
  app = module.createNestApplication();
  configureHttp(app, []);
  await app.init();
  db = app.get(DataSource);
  await db.runMigrations();
  for (const id of [owner, other, customer, admin]) {
    await db.manager.insert(User, {
      id,
      fullName: 'Example',
      email: id + '@example.test',
      role: id === customer ? 'CUSTOMER' : id === admin ? 'ADMIN' : 'OWNER',
      passwordHash: randomBytes(32).toString('hex'),
    });
  }
});
afterAll(async () => {
  await app?.close();
  if (created) await adminDb.query('DROP DATABASE ' + name);
  await adminDb.destroy();
});

async function addHall(isActive = true) {
  const hall = await db.manager.save(Hall, {
    ownerId: owner,
    name: 'Olive Hall',
    city: 'Hebron',
    address: 'West Road',
    dailyPrice: '1000.00',
    capacity: 150,
    isActive,
  });
  return hall.id;
}
function book(hallId: string, bookingDate: string, status: Booking['status']) {
  return db.manager.save(Booking, {
    hallId,
    customerId: customer,
    guestCount: 50,
    bookingDate,
    status,
    hallPrice: '1000.00',
    servicesTotal: '0.00',
    totalPrice: '1000.00',
  });
}
const block = (hallId: string, dates: string[], who = owner, reason?: string) =>
  api()
    .post(base(hallId) + '/block')
    .set('Authorization', token(who))
    .send({ dates, ...(reason ? { reason } : {}) });

it('closes several days at once and shows them in a real month calendar', async () => {
  const hallId = await addHall();
  const dates = [day(3), day(1), day(2)];
  const res = await block(hallId, dates, owner, 'Maintenance').expect(200);
  expect(res.body).toEqual({ blocked: [day(1), day(2), day(3)], alreadyBlocked: [] });
  expect(await db.manager.countBy(BlockedDate, { hallId })).toBe(3);

  const again = await block(hallId, [day(1), day(4)]).expect(200);
  expect(again.body).toEqual({ blocked: [day(4)], alreadyBlocked: [day(1)] });

  const month = day(1).slice(0, 7);
  const pub = await api().get(base(hallId)).query({ month }).expect(200);
  expect(pub.body.month).toBe(month);
  const found = pub.body.days.find((d: { date: string }) => d.date === day(1));
  expect(found).toEqual({ date: day(1), status: 'BLOCKED' });
  const mine = await api()
    .get(base(hallId) + '/mine')
    .query({ month })
    .set('Authorization', token(owner))
    .expect(200);
  expect(mine.body.days.find((d: { date: string }) => d.date === day(1))).toMatchObject({
    status: 'BLOCKED',
    reason: 'Maintenance',
  });
});

it('reports every day of the month with booked, past and available states', async () => {
  const hallId = await addHall();
  await book(hallId, day(5), 'CONFIRMED');
  await book(hallId, day(6), 'PENDING');
  const month = day(5).slice(0, 7);
  const res = await api()
    .get(base(hallId) + '/mine')
    .query({ month })
    .set('Authorization', token(owner))
    .expect(200);
  const [y, m] = month.split('-').map(Number);
  expect(res.body.days).toHaveLength(new Date(Date.UTC(y, m, 0)).getUTCDate());
  const of = (date: string) => res.body.days.find((d: { date: string }) => d.date === date);
  expect(of(day(5)).status).toBe('BOOKED');
  if (day(6).startsWith(month))
    expect(of(day(6))).toMatchObject({ status: 'AVAILABLE', pendingRequests: true });
  const current = await api().get(base(hallId)).expect(200);
  expect(current.body.month).toBe(now.slice(0, 7));
  expect(current.body.today).toBe(now);
  const yesterday = day(-1);
  if (yesterday.startsWith(current.body.month))
    expect(current.body.days.find((d: { date: string }) => d.date === yesterday).status).toBe(
      'PAST',
    );
  expect(
    current.body.days.every((d: object) => !('reason' in d) && !('pendingRequests' in d)),
  ).toBe(true);
});

it('refuses to close a day with a confirmed booking and changes nothing', async () => {
  const hallId = await addHall();
  await book(hallId, day(8), 'CONFIRMED');
  const res = await block(hallId, [day(7), day(8), day(9)]).expect(409);
  expect(res.body.message).toContain(day(8));
  expect(await db.manager.countBy(BlockedDate, { hallId })).toBe(0);
  await book(hallId, day(9), 'PENDING');
  await block(hallId, [day(9)]).expect(200);
});

it('reopens closed days in bulk', async () => {
  const hallId = await addHall();
  await block(hallId, [day(10), day(11), day(12)]).expect(200);
  const res = await api()
    .post(base(hallId) + '/unblock')
    .set('Authorization', token(owner))
    .send({ dates: [day(12), day(10), day(13)] })
    .expect(200);
  expect(res.body).toEqual({ unblocked: [day(10), day(12)], notBlocked: [day(13)] });
  const rows = await db.manager.findBy(BlockedDate, { hallId });
  expect(rows.map((r) => r.blockedDate)).toEqual([day(11)]);
});

it('stops other owners, customers, admins and guests', async () => {
  const hallId = await addHall();
  await block(hallId, [day(14)]).expect(200);
  const calls = [
    () => api().get(base(hallId) + '/mine'),
    () =>
      api()
        .post(base(hallId) + '/block')
        .send({ dates: [day(15)] }),
    () =>
      api()
        .post(base(hallId) + '/unblock')
        .send({ dates: [day(14)] }),
  ];
  for (const call of calls) {
    await call().expect(401);
    await call().set('Authorization', token(other)).expect(403);
    for (const user of [customer, admin])
      await call().set('Authorization', token(user)).expect(403);
  }
  const rows = await db.manager.findBy(BlockedDate, { hallId });
  expect(rows.map((r) => r.blockedDate)).toEqual([day(14)]);
});

it('rejects past, invalid and oversized date lists', async () => {
  const hallId = await addHall();
  for (const dates of [
    [],
    [day(-1)],
    ['2027-02-30'],
    ['2027-1-5'],
    [day(1), day(1)],
    Array.from({ length: 63 }, (_, i) => day(i + 1)),
    'tomorrow',
  ])
    await block(hallId, dates as string[]).expect(400);
  await api()
    .post(base(hallId) + '/block')
    .set('Authorization', token(owner))
    .send({ dates: [day(1)], hours: 3 })
    .expect(400);
  await api().get(base(hallId)).query({ month: '2027-13' }).expect(400);
  expect(await db.manager.countBy(BlockedDate, { hallId })).toBe(0);
});

it('hides inactive halls publicly while the owner can still manage them', async () => {
  const hallId = await addHall(false);
  await api().get(base(hallId)).expect(404);
  await block(hallId, [day(2)]).expect(200);
  const mine = await api()
    .get(base(hallId) + '/mine')
    .set('Authorization', token(owner))
    .expect(200);
  expect(mine.body.hall).toEqual({ id: hallId, name: 'Olive Hall', isActive: false });
  await api().get(base(randomUUID())).expect(404);
  await block(randomUUID(), [day(2)]).expect(404);
});

it('waits for a concurrent confirmation under the hall lock before deciding', async () => {
  const hallId = await addHall();
  const pending = await book(hallId, day(20), 'PENDING');
  const runner = db.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  await lockHall(runner.manager, hallId);
  await runner.manager.update(Booking, pending.id, { status: 'CONFIRMED' });
  const attempt = block(hallId, [day(20)]).then((r) => r.status);
  await new Promise((r) => setTimeout(r, 300));
  await runner.commitTransaction();
  await runner.release();
  expect(await attempt).toBe(409);
  expect(await db.manager.countBy(BlockedDate, { hallId })).toBe(0);
});
