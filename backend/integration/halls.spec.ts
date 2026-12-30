import 'dotenv/config';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomBytes, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureHttp } from '../src/config/http';
import { Booking, Hall, User } from '../src/database/entities';
import { postgresOptions } from '../src/database/postgres';
import { HallsModule } from '../src/modules/halls/halls.module';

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
const input = {
  name: 'Olive Hall',
  city: 'Hebron',
  address: 'West Road',
  dailyPrice: '100.25',
  capacity: 150,
};
const api = () => request(app.getHttpServer());
const token = (id: string) => 'Bearer ' + app.get(JwtService).sign({ version: 0 }, { subject: id });
const path = '/api/halls';

beforeAll(async () => {
  await adminDb.initialize();
  await adminDb.query('CREATE DATABASE ' + name);
  created = true;
  const module = await Test.createTestingModule({
    imports: [TypeOrmModule.forRoot(postgresOptions(root + name)), HallsModule],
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
async function create() {
  const res = await api().post(path).set('Authorization', token(owner)).send(input).expect(201);
  return res.body.id as string;
}
it('publishes a new hall using the authenticated owner', async () => {
  const id = await create();
  const result = await api()
    .get(path + '/' + id)
    .expect(200);
  expect(result.body).toMatchObject({ ...input, ownerId: owner, isActive: true });
  expect(result.body.owner).toBeUndefined();
  expect((await api().get(path).expect(200)).body.items).toContainEqual(
    expect.objectContaining({ id }),
  );
  await api()
    .post(path)
    .set('Authorization', token(owner))
    .send({ ...input, ownerId: other })
    .expect(400);
});
it('saves a photo with the hall and lets its owner replace or remove it', async () => {
  const image = sharp({ create: { width: 1600, height: 800, channels: 3, background: 'white' } });
  const png = await image.png().toBuffer();
  const created = await api()
    .post(path)
    .set('Authorization', token(owner))
    .field('hall', JSON.stringify(input))
    .attach('photo', png, 'hall.png')
    .expect(201);
  const url = path + '/' + created.body.id;
  const original = created.body.imageUrl;
  expect(original).toMatch(/^data:image\/webp;base64,/);
  const saved = Buffer.from(original.split(',')[1], 'base64');
  expect(await sharp(saved).metadata()).toMatchObject({ format: 'webp', width: 1200, height: 600 });
  await api().patch(url).set('Authorization', token(owner)).send({ capacity: 200 }).expect(200);
  expect((await api().get(url).expect(200)).body.imageUrl).toBe(original);

  const replace = (user: string) =>
    api().patch(url).set('Authorization', token(user)).field('hall', '{}');
  const jpeg = await image.negate().jpeg().toBuffer();
  await replace(other).attach('photo', jpeg, 'new.jpg').expect(403);
  expect((await api().get(url).expect(200)).body.imageUrl).toBe(original);
  await replace(owner).attach('photo', jpeg, 'new.jpg').expect(200);
  expect((await api().get(url).expect(200)).body.imageUrl).not.toBe(original);
  await api().patch(url).set('Authorization', token(owner)).send({ imageUrl: null }).expect(200);
  expect((await api().get(url).expect(200)).body.imageUrl).toBeNull();
});

it('checks the role, hall fields, file contents and upload size before creating a hall', async () => {
  const upload = (user: string, fields = JSON.stringify(input)) =>
    api().post(path).set('Authorization', token(user)).field('hall', fields);
  const bad = Buffer.from('not a photo');
  await upload(customer).attach('photo', bad, 'photo.png').expect(403);
  await upload(owner, 'invalid').attach('photo', bad, 'photo.png').expect(400);
  await upload(owner, JSON.stringify({ ...input, ownerId: other })).expect(400);
  await upload(owner).attach('photo', bad, 'photo.jpg').expect(400);
  await upload(owner).attach('photo', Buffer.alloc(5 * 1024 * 1024 + 1), 'large.png').expect(413);
});

it('allows edits only by the owner', async () => {
  const id = await create(),
    url = path + '/' + id;
  await api().patch(url).set('Authorization', token(other)).send({ capacity: 60 }).expect(403);
  await api().delete(url).set('Authorization', token(other)).expect(403);
  await api().patch(url).set('Authorization', token(owner)).send({ ownerId: other }).expect(400);
  await api().patch(url).set('Authorization', token(owner)).send({ city: null }).expect(400);
  const result = await api()
    .patch(url)
    .set('Authorization', token(owner))
    .send({ capacity: 200, dailyPrice: '123.4' })
    .expect(200);
  expect(result.body).toMatchObject({ capacity: 200, dailyPrice: '123.40', ownerId: owner });
});
it('keeps management private even from admins', async () => {
  const id = await create();
  await api()
    .get(path + '/mine')
    .expect(401);
  for (const user of [customer, admin]) {
    const auth = token(user);
    await api()
      .get(path + '/mine')
      .set('Authorization', auth)
      .expect(403);
    await api().post(path).set('Authorization', auth).send(input).expect(403);
    await api()
      .patch(path + '/' + id)
      .set('Authorization', auth)
      .send({ name: 'New' })
      .expect(403);
    await api()
      .delete(path + '/' + id)
      .set('Authorization', auth)
      .expect(403);
  }
});
it('hides inactive halls publicly, preserves bookings and supports reactivation', async () => {
  const id = await create(),
    url = path + '/' + id,
    auth = token(owner);
  await db.manager.insert(Booking, {
    hallId: id,
    customerId: customer,
    guestCount: 90,
    bookingDate: '2025-01-10',
    hallPrice: '100.25',
    servicesTotal: '0',
    totalPrice: '100.25',
  });
  await api().delete(url).set('Authorization', auth).expect(200);
  await api().get(url).expect(404);
  expect((await api().get(path)).body.items.some((h: Hall) => h.id === id)).toBe(false);
  expect(
    (
      await api()
        .get(path + '/mine')
        .set('Authorization', auth)
        .expect(200)
    ).body.items,
  ).toContainEqual(expect.objectContaining({ id, isActive: false }));
  expect(
    (
      await api()
        .get(path + '/mine')
        .set('Authorization', token(other))
    ).body.total,
  ).toBe(0);
  expect(await db.manager.countBy(Booking, { hallId: id })).toBe(1);
  await api().patch(url).set('Authorization', auth).send({ isActive: true }).expect(200);
  await api().get(url).expect(200);
});
it('rejects invalid fields', async () => {
  for (const bad of [
    { name: ' ' },
    { city: '' },
    { address: '' },
    { capacity: 0 },
    { capacity: 2.2 },
    { dailyPrice: '0.00' },
    { dailyPrice: '1.999' },
    { dailyPrice: 20 },
    { imageUrl: 'broken' },
    { latitude: 91 },
    { longitude: -181 },
    { isActive: false },
  ]) {
    await api()
      .post(path)
      .set('Authorization', token(owner))
      .send({ ...input, ...bad })
      .expect(400);
  }
});
it('filters, sorts numerically and pages matching halls', async () => {
  for (const [i, dailyPrice] of ['9.95', '100.00', '10.50'].entries()) {
    await db.manager.insert(Hall, {
      ...input,
      ownerId: other,
      name: 'Rose ' + i,
      capacity: 100 + i,
      dailyPrice,
    });
  }
  const filter =
    path + '?search=rose&city=hebron&minCapacity=101&minPrice=10.50&maxPrice=100&limit=1';
  const first = await api().get(filter).expect(200);
  expect(first.body).toMatchObject({ total: 2, totalPages: 2, items: [{ dailyPrice: '10.50' }] });
  expect((await api().get(filter + '&page=2')).body.items[0].dailyPrice).toBe('100.00');
  expect((await api().get(filter + '&sort=capacity&direction=ASC')).body.items[0].capacity).toBe(
    101,
  );
  for (const query of [
    'limit=101',
    'sort=ownerId',
    'minPrice=2&maxPrice=1',
    'ownerId=x',
    'minCapacity=-2',
  ])
    await api()
      .get(path + '?' + query)
      .expect(400);
});
