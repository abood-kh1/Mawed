import 'dotenv/config';
import { randomUUID, randomBytes } from 'node:crypto';
import { DataSource } from 'typeorm';
import { createConnection } from 'mongoose';
import { postgresOptions } from '../src/database/postgres';
import {
  User,
  Hall,
  HallService,
  Booking,
  BookingService,
  BlockedDate,
} from '../src/database/entities';
import { documents, ensureIndexes } from '../src/database/documents';
import { lockHall } from '../src/database/lock-hall';

jest.setTimeout(60000);
// Never use application URLs for creation, migrations or teardown.
const name = 'mawed_test_' + randomBytes(12).toString('hex');
const local = (key: string) => encodeURIComponent(process.env[key] || '');
const pg = 'postgresql://mawed:' + local('POSTGRES_PASSWORD') + '@127.0.0.1:5433/';
const admin = new DataSource({ type: 'postgres', url: pg + 'postgres' });
const db = new DataSource(postgresOptions(pg + name));
const mongo = createConnection();
const { prefs, notices, logs } = documents(mongo);
let created = false;
const ownerId = randomUUID(),
  customerId = randomUUID(),
  hallId = randomUUID(),
  other = randomUUID();
const user = {
  fullName: 'Fixture',
  passwordHash: randomBytes(64).toString('hex'),
  email: 'demo@example.test',
  role: 'CUSTOMER' as const,
};
const hall = {
  ownerId,
  name: 'Test',
  city: 'Hebron',
  address: 'Main',
  capacity: 100,
  dailyPrice: '125.50',
};
const service = {
  id: randomUUID(),
  hallId,
  name: 'Flowers',
  price: '25.10',
  pricingType: 'FIXED' as const,
};
const booking = {
  hallId,
  customerId,
  bookingDate: '2030-04-01',
  guestCount: 10,
  hallPrice: '125.50',
  servicesTotal: '25.10',
  totalPrice: '150.60',
};
const selection = {
  bookingId: randomUUID(),
  hallServiceId: service.id,
  serviceName: service.name,
  pricingType: service.pricingType,
  quantity: 1,
  unitPrice: '25.10',
  subtotal: '25.10',
};
const block = { hallId, blockedDate: '2030-04-02' };
beforeAll(async () => {
  await admin.initialize();
  await admin.query('CREATE DATABASE ' + name);
  created = true;
  await db.initialize();
  await db.runMigrations();
  await db.undoLastMigration();
  expect(await db.query("SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name IN ('google_sub','reset_hash','reset_until')")).toEqual([]);
  await db.undoLastMigration();
  expect(await db.query("SELECT column_name FROM information_schema.columns WHERE table_name='users' AND column_name='token_version'")).toEqual([]);
  await db.undoLastMigration();
  expect(
    await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> 'migrations'",
    ),
  ).toEqual([]);
  await db.runMigrations();
  await db.manager.insert(User, [
    { ...user, id: ownerId, email: 'owner@example.test', role: 'OWNER' },
    { ...user, id: customerId },
  ]);
  await db.manager.insert(Hall, [
    { ...hall, id: hallId },
    { ...hall, id: other },
  ]);
  await db.manager.insert(HallService, service);
  await db.manager.insert(Booking, { ...booking, id: selection.bookingId });
  await db.manager.insert(BookingService, selection);
  await db.manager.insert(BlockedDate, block);
  await mongo.openUri(
    'mongodb://mawed:' + local('MONGO_PASSWORD') + '@127.0.0.1:27018/' + name + '?authSource=admin',
  );
  await ensureIndexes(mongo);
});
afterAll(async () => {
  if (db.isInitialized) await db.destroy();
  if (created) await admin.query('DROP DATABASE ' + name);
  if (admin.isInitialized) await admin.destroy();
  if (mongo.readyState === 1 && mongo.name === name) await mongo.dropDatabase();
  await mongo.close();
});
const m = db.manager;
describe('PostgreSQL', () => {
  it('reapplies six tables without drift and installs seven restrictive FKs', async () => {
    expect(
      (
        await db.query(
          "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> 'migrations' ORDER BY tablename",
        )
      ).map((r: { tablename: string }) => r.tablename),
    ).toEqual(['blocked_dates', 'booking_services', 'bookings', 'hall_services', 'halls', 'users']);
    expect(
      await db.query(
        "SELECT 1 FROM pg_constraint WHERE contype='f' AND confdeltype='r' AND connamespace='public'::regnamespace",
      ),
    ).toHaveLength(7);
    expect((await db.driver.createSchemaBuilder().log()).upQueries).toHaveLength(0);
    expect(
      (
        await db.query(
          "SELECT indexdef FROM pg_indexes WHERE indexname='uq_confirmed_hall_booking'",
        )
      )[0].indexdef,
    ).toMatch(/UNIQUE.*hall_id, booking_date.*WHERE.*CONFIRMED/);
  });
  it('normalizes email and hides even explicitly loaded password hashes', async () => {
    await expect(m.insert(User, { ...user, email: ' DEMO@EXAMPLE.TEST ' })).rejects.toMatchObject({
      code: '23505',
    });
    expect((await m.findOneByOrFail(User, { id: customerId })).passwordHash).toBeUndefined();
    const loaded = await m.findOneOrFail(User, {
      where: { id: customerId },
      select: { passwordHash: true },
    });
    expect(loaded.passwordHash).toBe(user.passwordHash);
    expect(JSON.stringify(loaded)).not.toContain(user.passwordHash);
  });
  it.each([
    ['invalid owner', () => m.insert(Hall, { ...hall, ownerId: randomUUID() }), '23503'],
    [
      'invalid customer',
      () => m.insert(Booking, { ...booking, customerId: randomUUID() }),
      '23503',
    ],
    ['role', () => m.query("UPDATE users SET role='BAD'"), '22P02'],
    ['status', () => m.query("UPDATE bookings SET status='BAD'"), '22P02'],
    ['capacity', () => m.insert(Hall, { ...hall, capacity: 0 }), '23514'],
    ['coordinates', () => m.insert(Hall, { ...hall, longitude: 181 }), '23514'],
    ['daily price', () => m.insert(Hall, { ...hall, dailyPrice: '-1' }), '23514'],
    ['service price', () => m.update(HallService, service.id, { price: '-1' }), '23514'],
    ['guest count', () => m.insert(Booking, { ...booking, guestCount: 0 }), '23514'],
    [
      'negative snapshot',
      () => m.insert(Booking, { ...booking, hallPrice: '-1', totalPrice: '24.10' }),
      '23514',
    ],
    ['total', () => m.insert(Booking, { ...booking, totalPrice: '1' }), '23514'],
    [
      'subtotal',
      () => m.update(BookingService, { bookingId: selection.bookingId }, { subtotal: '2' }),
      '23514',
    ],
    [
      'fixed quantity',
      () =>
        m.update(
          BookingService,
          { bookingId: selection.bookingId },
          { quantity: 2, subtotal: '50.20' },
        ),
      '23514',
    ],
    ['duplicate selection', () => m.insert(BookingService, { ...selection }), '23505'],
    ['duplicate block', () => m.insert(BlockedDate, { ...block }), '23505'],
    ['delete hall', () => m.delete(Hall, hallId), '23503'],
    ['delete service', () => m.delete(HallService, service.id), '23503'],
  ] as const)('rejects %s', async (_, attempt, code) => {
    await expect(attempt()).rejects.toMatchObject({ code });
  });
  it('round trips dates and preserves original prices and names', async () => {
    await m.update(Hall, hallId, { dailyPrice: '200' });
    await m.update(HallService, service.id, { price: '40', name: 'New' });
    expect(await m.findOneByOrFail(Booking, { id: selection.bookingId })).toMatchObject({
      ...booking,
      status: 'PENDING',
    });
    expect(
      await m.findOneByOrFail(BookingService, { bookingId: selection.bookingId }),
    ).toMatchObject(selection);
    expect(await m.findOneByOrFail(BlockedDate, { hallId })).toMatchObject(block);
  });
  it('allows multiple pending, rejected and cancelled requests and independent confirmations', async () => {
    for (const status of ['PENDING', 'PENDING', 'REJECTED', 'CANCELLED', 'CONFIRMED'] as const)
      await m.insert(Booking, { ...booking, status });
    await m.insert(Booking, { ...booking, hallId: other, status: 'CONFIRMED' });
    await m.insert(Booking, { ...booking, bookingDate: '2030-04-03', status: 'CONFIRMED' });
    await expect(m.insert(Booking, { ...booking, status: 'CONFIRMED' })).rejects.toMatchObject({
      constraint: 'uq_confirmed_hall_booking',
    });
  });
  it('admits one concurrent confirmation', async () => {
    const attempt = () =>
      db.transaction((tx) =>
        tx.insert(Booking, { ...booking, bookingDate: '2030-04-04', status: 'CONFIRMED' }),
      );
    const results = await Promise.allSettled([attempt(), attempt()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({
      reason: { code: '23505', constraint: 'uq_confirmed_hall_booking' },
    });
  });
  it('observes a real same-hall lock wait until commit', async () => {
    const a = db.createQueryRunner(),
      b = db.createQueryRunner();
    await a.startTransaction();
    await b.startTransaction();
    try {
      await lockHall(a.manager, hallId);
      const [{ pid }] = await b.query('SELECT pg_backend_pid() pid');
      const waiting = lockHall(b.manager, hallId);
      let blocked = false;
      for (let i = 0; i < 50 && !blocked; i++) {
        blocked = (
          await a.query('SELECT pg_backend_pid()=ANY(pg_blocking_pids($1)) AS blocked', [pid])
        )[0].blocked;
      }
      await a.commitTransaction();
      await waiting;
      expect(blocked).toBe(true);
    } finally {
      if (a.isTransactionActive) await a.rollbackTransaction();
      await b.rollbackTransaction();
      await a.release();
      await b.release();
    }
  });
  it.each([true, false])(
    'serializes confirmation and blocking, confirm first requested %s',
    async (first) => {
      const day = first ? '2030-04-05' : '2030-04-06';
      const pending = { ...booking, bookingDate: day, id: randomUUID() };
      await m.insert(Booking, pending);
      const compete = (confirm: boolean) =>
        db.transaction('READ COMMITTED', async (tx) => {
          await lockHall(tx, hallId);
          if (
            (await tx.existsBy(BlockedDate, { hallId, blockedDate: day })) ||
            (await tx.existsBy(Booking, { hallId, bookingDate: day, status: 'CONFIRMED' }))
          )
            return false;
          if (confirm) await tx.update(Booking, pending.id, { status: 'CONFIRMED' });
          else await tx.insert(BlockedDate, { hallId, blockedDate: day });
          return true;
        });
      expect((await Promise.all([compete(first), compete(!first)])).sort()).toEqual([false, true]);
      expect(
        (await m.countBy(BlockedDate, { hallId, blockedDate: day })) +
          (await m.countBy(Booking, { hallId, bookingDate: day, status: 'CONFIRMED' })),
      ).toBe(1);
    },
  );
});
describe('MongoDB', () => {
  const userId = customerId;
  it('verifies collections and compound indexes', async () => {
    await ensureIndexes(mongo);
    expect((await mongo.db!.listCollections().toArray()).map((c) => c.name).sort()).toEqual([
      'activity_logs',
      'notifications',
      'user_preferences',
    ]);
    expect(await logs.listIndexes()).toContainEqual(
      expect.objectContaining({ key: { entityType: 1, entityId: 1, createdAt: -1 } }),
    );
    expect(await notices.listIndexes()).toContainEqual(
      expect.objectContaining({ key: { userId: 1, createdAt: -1 } }),
    );
  });
  it('defaults preferences and enforces uniqueness', async () => {
    expect((await prefs.create({ userId })).toObject()).toMatchObject({
      theme: 'light',
      language: 'ar',
      emailNotifications: true,
    });
    await expect(prefs.create({ userId })).rejects.toMatchObject({ code: 11000 });
  });
  it.each([{ theme: 'blue' }, { language: 'fr' }, { userId: 'bad' }])(
    'rejects %j',
    async (value) => {
      await expect(prefs.create({ userId, ...value })).rejects.toMatchObject({
        name: 'ValidationError',
      });
    },
  );
  it('defaults notifications to unread', async () => {
    expect(
      (await notices.create({ userId, type: 'TEST', title: 'Hi', message: 'Hello' })).isRead,
    ).toBe(false);
    await expect(notices.create({ userId })).rejects.toMatchObject({ name: 'ValidationError' });
  });
  it('round trips nested activity metadata and rejects credential keys', async () => {
    const event = { userId, entityId: hallId, entityType: 'hall', action: 'TEST' };
    const metadata = { details: { fields: ['city'] } };
    const saved = await logs.create({ ...event, metadata });
    expect((await logs.findById(saved.id))?.metadata).toEqual(metadata);
    await expect(
      logs.create({ ...event, metadata: { nested: { token: 'x' } } }),
    ).rejects.toMatchObject({ name: 'ValidationError' });
  });
});
