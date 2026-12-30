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
import { Booking, BookingService, Hall, HallService, User } from '../src/database/entities';
import { postgresOptions } from '../src/database/postgres';
import { HallServicesModule } from '../src/modules/hall-services/hall-services.module';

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
const input = { name: 'Photography', price: '200.5', pricingType: 'FIXED' };
const api = () => request(app.getHttpServer());
const token = (id: string) => 'Bearer ' + app.get(JwtService).sign({ version: 0 }, { subject: id });
const listPath = (hallId: string) => '/api/halls/' + hallId + '/services';
const itemPath = (id: string) => '/api/services/' + id;

beforeAll(async () => {
  await adminDb.initialize();
  await adminDb.query('CREATE DATABASE ' + name);
  created = true;
  const module = await Test.createTestingModule({
    imports: [TypeOrmModule.forRoot(postgresOptions(root + name)), HallServicesModule],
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

async function addHall(ownerId = owner) {
  const hall = await db.manager.save(Hall, {
    ownerId,
    name: 'Olive Hall',
    city: 'Hebron',
    address: 'West Road',
    dailyPrice: '1000.00',
    capacity: 150,
  });
  return hall.id;
}
async function addService(hallId: string, body: object = input) {
  const res = await api()
    .post(listPath(hallId))
    .set('Authorization', token(owner))
    .send(body)
    .expect(201);
  return res.body.id as string;
}

it('saves fixed and per-guest services and lists them publicly', async () => {
  const hallId = await addHall();
  const id = await addService(hallId);
  await addService(hallId, {
    name: ' Hospitality ',
    description: 'Coffee and sweets',
    price: '5',
    pricingType: 'PER_GUEST',
  });
  expect(await db.manager.findOneByOrFail(HallService, { id })).toMatchObject({
    hallId,
    name: 'Photography',
    price: '200.50',
    pricingType: 'FIXED',
    isActive: true,
  });
  const res = await api().get(listPath(hallId)).expect(200);
  expect(res.body).toMatchObject([
    { name: 'Hospitality', price: '5.00', pricingType: 'PER_GUEST' },
    { name: 'Photography', price: '200.50', pricingType: 'FIXED' },
  ]);
});

it('edits fields without moving the service to another hall', async () => {
  const hallId = await addHall();
  const url = itemPath(await addService(hallId));
  const auth = token(owner);
  const res = await api()
    .patch(url)
    .set('Authorization', auth)
    .send({ name: 'Decor', price: '7.25', pricingType: 'PER_GUEST', description: 'Flowers' })
    .expect(200);
  expect(res.body).toMatchObject({
    hallId,
    name: 'Decor',
    price: '7.25',
    pricingType: 'PER_GUEST',
    description: 'Flowers',
  });
  const cleared = await api()
    .patch(url)
    .set('Authorization', auth)
    .send({ description: null })
    .expect(200);
  expect(cleared.body).toMatchObject({ description: null, name: 'Decor' });
  for (const bad of [{}, { hallId: await addHall() }, { name: null }, { isActive: 'false' }])
    await api().patch(url).set('Authorization', auth).send(bad).expect(400);
});

it('blocks owners of other halls and leaves the data untouched', async () => {
  const hallId = await addHall();
  const id = await addService(hallId);
  const auth = token(other);
  await api()
    .get(listPath(hallId) + '/mine')
    .set('Authorization', auth)
    .expect(403);
  await api().post(listPath(hallId)).set('Authorization', auth).send(input).expect(403);
  await api().patch(itemPath(id)).set('Authorization', auth).send({ price: '1' }).expect(403);
  await api().delete(itemPath(id)).set('Authorization', auth).expect(403);
  const rows = await db.manager.findBy(HallService, { hallId });
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ id, price: '200.50', isActive: true });
});

it('denies guests, customers and admins', async () => {
  const hallId = await addHall();
  const id = await addService(hallId);
  const calls = [
    () => api().get(listPath(hallId) + '/mine'),
    () => api().post(listPath(hallId)).send(input),
    () => api().patch(itemPath(id)).send({ price: '1' }),
    () => api().delete(itemPath(id)),
  ];
  for (const call of calls) {
    await call().expect(401);
    for (const user of [customer, admin])
      await call().set('Authorization', token(user)).expect(403);
  }
});

it('hides disabled services from customers and keeps booking history', async () => {
  const hallId = await addHall();
  const id = await addService(hallId);
  const auth = token(owner);
  const booking = await db.manager.save(Booking, {
    hallId,
    customerId: customer,
    guestCount: 90,
    bookingDate: '2030-01-10',
    hallPrice: '1000.00',
    servicesTotal: '200.50',
    totalPrice: '1200.50',
  });
  await db.manager.insert(BookingService, {
    bookingId: booking.id,
    hallServiceId: id,
    serviceName: 'Photography',
    pricingType: 'FIXED',
    unitPrice: '200.50',
    quantity: 1,
    subtotal: '200.50',
  });
  await api().patch(itemPath(id)).set('Authorization', auth).send({ price: '999' }).expect(200);
  const off = await api().delete(itemPath(id)).set('Authorization', auth).expect(200);
  expect(off.body.isActive).toBe(false);
  expect((await api().get(listPath(hallId)).expect(200)).body).toEqual([]);
  const mine = await api()
    .get(listPath(hallId) + '/mine')
    .set('Authorization', auth)
    .expect(200);
  expect(mine.body).toMatchObject({
    hall: { id: hallId, name: 'Olive Hall', isActive: true },
    items: [{ id, isActive: false }],
  });
  expect(await db.manager.findOneByOrFail(BookingService, { bookingId: booking.id })).toMatchObject(
    { unitPrice: '200.50', subtotal: '200.50' },
  );
  await api().patch(itemPath(id)).set('Authorization', auth).send({ isActive: true }).expect(200);
  expect((await api().get(listPath(hallId))).body).toHaveLength(1);
});

it('hides services of inactive halls publicly while the owner can still manage them', async () => {
  const hallId = await addHall();
  await db.manager.update(Hall, hallId, { isActive: false });
  await addService(hallId);
  await api().get(listPath(hallId)).expect(404);
  await api()
    .get(listPath(hallId) + '/mine')
    .set('Authorization', token(owner))
    .expect(200);
});

it('rejects invalid input and unknown records', async () => {
  const hallId = await addHall();
  const auth = token(owner);
  for (const bad of [
    { name: ' ' },
    { name: 'x'.repeat(161) },
    { price: '-1' },
    { price: '1.999' },
    { price: 20 },
    { price: 'NaN' },
    { pricingType: 'HOURLY' },
    { pricingType: undefined },
    { hallId },
    { isActive: false },
  ])
    await api()
      .post(listPath(hallId))
      .set('Authorization', auth)
      .send({ ...input, ...bad })
      .expect(400);
  expect(await db.manager.countBy(HallService, { hallId })).toBe(0);
  const missing = randomUUID();
  await api().get(listPath(missing)).expect(404);
  await api().post(listPath(missing)).set('Authorization', auth).send(input).expect(404);
  await api().patch(itemPath(missing)).set('Authorization', auth).send({ price: '1' }).expect(404);
  await api().get(listPath('bad')).expect(400);
});
