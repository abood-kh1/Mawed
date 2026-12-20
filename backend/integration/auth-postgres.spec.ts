import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { configureHttp } from '../src/config/http';
import { User } from '../src/database/entities';
import { postgresOptions } from '../src/database/postgres';
import { ListUsersDto } from '../src/modules/auth/dto';
import { AuthModule } from '../src/modules/auth/auth.module';
import { PasswordService } from '../src/modules/auth/passwords';
import { EmailTakenError, PostgresUserRepository } from '../src/modules/auth/users.repository';

jest.setTimeout(30000);
const name = 'mawed_test_' + randomBytes(12).toString('hex');
const root = 'postgresql://mawed:' + encodeURIComponent(process.env.POSTGRES_PASSWORD ?? '') +
  '@127.0.0.1:5433/';
const owner = new DataSource({ type: 'postgres', url: root + 'postgres' });
const db = new DataSource(postgresOptions(root + name));
let created = false;
let repo: PostgresUserRepository;
let id: string;
const record = {
  fullName: 'A fixture', email: 'fixture@example.test', role: 'OWNER' as const,
  passwordHash: 'inert-fixture-value',
};

beforeAll(async () => {
  await owner.initialize();
  await owner.query('CREATE DATABASE ' + name);
  created = true;
  await db.initialize();
  await db.runMigrations();
  repo = new PostgresUserRepository(db.getRepository(User));
  id = (await repo.create(record)).id;
});
afterAll(async () => {
  if (db.isInitialized) await db.destroy();
  if (created) await owner.query('DROP DATABASE ' + name);
  if (owner.isInitialized) await owner.destroy();
});

it('loads the hash only in the login query and never serializes it', async () => {
  const login = await repo.findForLogin(record.email);
  expect(login?.passwordHash).toBe(record.passwordHash);
  expect(JSON.parse(JSON.stringify(login))).not.toHaveProperty('passwordHash');
  expect((await repo.findById(id))?.passwordHash).toBeUndefined();
  expect((await repo.list(new ListUsersDto()))[0][0].passwordHash).toBeUndefined();
});

it('enforces canonical email uniqueness at the database boundary', async () => {
  await expect(repo.create({ ...record, email: ' FIXTURE@EXAMPLE.TEST ' }))
    .rejects.toBeInstanceOf(EmailTakenError);
  expect(await db.getRepository(User).countBy({ email: record.email })).toBe(1);
});

it('updates only the target profile and declines inactive writes', async () => {
  const secondary = await repo.create({ ...record, email: 'separate@example.test' });
  await expect(repo.updateProfile(id, { fullName: 'Updated', phone: '+970123' }))
    .resolves.toMatchObject({ fullName: 'Updated', phone: '+970123', role: 'OWNER' });
  expect((await repo.findById(secondary.id))?.fullName).toBe(record.fullName);
  try {
    await expect(repo.updateStatus(id, false)).resolves.toMatchObject({ isActive: false });
    await expect(repo.updateProfile(id, { fullName: 'Not applied' })).resolves.toBeNull();
    expect((await repo.findById(id))?.fullName).toBe('Updated');
  } finally {
    await repo.updateStatus(id, true);
  }
});

it('disallows changes to administrator status at the repository boundary', async () => {
  const repository = db.getRepository(User);
  const admin = await repository.save(repository.create({
    ...record, role: 'ADMIN', email: 'admin@example.test',
  }));
  await expect(repo.updateStatus(admin.id, false)).resolves.toBeNull();
  expect((await repo.findById(admin.id))?.isActive).toBe(true);
});

it('checks the current PostgreSQL account on every protected request', async () => {
  const module = await Test.createTestingModule({
    imports: [TypeOrmModule.forRoot(postgresOptions(root + name)), AuthModule],
  }).overrideProvider(ConfigService)
    .useValue(new ConfigService({ JWT_SECRET: randomBytes(32).toString('hex') }))
    .compile();
  const app = module.createNestApplication();
  try {
    configureHttp(app, ['http://localhost:4200']);
    await app.init();
    const api = request(app.getHttpServer());
    const password = randomBytes(16).toString('hex');
    const email = 'customer@example.test';
    const admin = 'manager@example.test';
    await db.getRepository(User).insert({
      email: admin, fullName: 'Manager', role: 'ADMIN',
      passwordHash: await app.get(PasswordService).hash(password),
    });
    const login = async (email: string) => {
      const response = await api.post('/api/auth/login').send({ email, password }).expect(200);
      return 'Bearer ' + response.body.accessToken;
    };
    const input = { email, password, fullName: 'Customer', role: 'CUSTOMER' };
    const signup = await api.post('/api/auth/register').send(input).expect(201);
    await api.post('/api/auth/register').send({ ...input, email: email.toUpperCase() }).expect(409);
    const customerToken = await login(email);
    await api.get('/api/users').set('Authorization', customerToken).expect(403);
    await api.patch('/api/users/me').set('Authorization', customerToken)
      .send({ phone: '+970 1234567' }).expect(200);
    const saved = await repo.findById(signup.body.id);
    expect(saved).toMatchObject({ fullName: 'Customer', phone: '+970 1234567' });
    const adminToken = await login(admin);
    const list = (query: string) => api.get('/api/users?' + query).set('Authorization', adminToken);
    const found = await list('search=CUSTOMER@&role=CUSTOMER&status=active').expect(200);
    expect(found.body).toMatchObject({total:1,items:[{id:signup.body.id}]});
    expect(found.body.items[0]).not.toHaveProperty('tokenVersion');
    const second = await list('search=example.test&sort=email&direction=ASC&page=2&limit=1').expect(200);
    expect(second.body.items[0].email).toBe('customer@example.test');
    expect((await list('search=customer&role=OWNER').expect(200)).body.total).toBe(0);
    const status = '/api/users/' + signup.body.id + '/status';
    await api.patch(status).set('Authorization', adminToken).send({ isActive: false }).expect(200);
    expect((await list('status=inactive&search=cust').expect(200)).body.total).toBe(1);
    await api.get('/api/auth/me').set('Authorization', customerToken).expect(401);
    await api.patch('/api/users/me').set('Authorization', customerToken)
      .send({ phone: null }).expect(401);
    await api.post('/api/auth/login').send({ email, password }).expect(401);
    await api.patch(status).set('Authorization', adminToken).send({ isActive: true }).expect(200);
    await api.get('/api/auth/me').set('Authorization', customerToken).expect(401);
    const me = await api.get('/api/auth/me').set('Authorization', await login(email)).expect(200);
    expect(me.body).toMatchObject({ phone: saved?.phone, isActive: true });
    expect(me.body).not.toHaveProperty('passwordHash');
    await db.getRepository(User).update({ email: admin }, { role: 'OWNER' });
    await api.get('/api/users').set('Authorization', adminToken).expect(403);
  } finally {
    await app.close();
  }
});
