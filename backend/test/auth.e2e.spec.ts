import { LoginLimitGuard } from '../src/modules/auth/login-limit.guard';
import { INestApplication } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { configureHttp } from '../src/config/http';
import { User } from '../src/database/entities';
import { AuthController, UsersController } from '../src/modules/auth/auth.controller';
import { AuthGuard, RolesGuard } from '../src/modules/auth/auth.guard';
import { AuthService, TOKEN_AUDIENCE, TOKEN_ISSUER, TOKEN_TTL_SECONDS } from '../src/modules/auth/auth.service';
import { ListUsersDto, ProfileDto, RegisterDto } from '../src/modules/auth/dto';
import { PasswordService } from '../src/modules/auth/passwords';
import { EmailTakenError, UserRepository } from '../src/modules/auth/users.repository';

jest.setTimeout(30000);

class FixtureUsers implements UserRepository {
  readonly rows = new Map<string, User>();

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }
  async findForLogin(email: string) {
    return [...this.rows.values()].find(row => row.email === email) ?? null;
  }
  async create(input: Pick<RegisterDto, 'fullName' | 'email' | 'role'> & { passwordHash: string }) {
    if (await this.findForLogin(input.email)) {
      throw new EmailTakenError();
    }
    const u = Object.assign(new User(), input, {
      id: randomUUID(), isActive: true, phone: null, createdAt: new Date(), updatedAt: new Date(),
    });
    this.rows.set(u.id, u);
    return u;
  }
  async list({page, limit}: ListUsersDto): Promise<[User[], number]> {
    return [[...this.rows.values()].slice((page - 1) * limit, page * limit), this.rows.size];
  }
  async updateProfile(id: string, input: ProfileDto) {
    const u = await this.findById(id);
    return u?.isActive ? Object.assign(u, input) : null;
  }
  async updateStatus(id: string, active: boolean) {
    const u = await this.findById(id);
    return !u || u.role === 'ADMIN' ? null : Object.assign(u, { isActive: active, tokenVersion: u.tokenVersion + 1 });
  }
}

const fixture = {
  name: 'Test User', password: 'correct demo password',
  email: 'sample@example.test',
};
const secret = randomBytes(32);
const users = new FixtureUsers();
let app: INestApplication;
let jwt: JwtService;
let admin: User;
let customer: User;
let owner: User;
let hash: string;
const auth = (u: User) => 'Bearer ' + jwt.sign({ version: u.tokenVersion }, { subject: u.id });
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  const module = await Test.createTestingModule({
    imports: [JwtModule.register({ secret, signOptions: { issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE,
      algorithm: 'HS256', expiresIn: TOKEN_TTL_SECONDS } })],
    controllers: [AuthController, UsersController],
    providers: [AuthService, AuthGuard, RolesGuard, PasswordService, { provide: UserRepository, useValue: users }],
  }).compile();
  app = module.createNestApplication();
  configureHttp(app, ['http://localhost:4200']);
  await app.init();
  jwt = app.get(JwtService);
  hash = await app.get(PasswordService).hash(fixture.password);
});

beforeEach(async () => {
  users.rows.clear();
  const entity = (email: string, role: 'CUSTOMER' | 'OWNER') =>
    users.create({ email, fullName: fixture.name, role, passwordHash: hash });
  admin = await entity('admin@example.test', 'CUSTOMER');
  admin.role = 'ADMIN';
  customer = await entity(fixture.email, 'CUSTOMER');
  owner = await entity('owner@example.test', 'OWNER');
});

afterAll(async () => { if (app) await app.close(); });

it('registers a canonical owner email without exposing or storing plaintext', async () => {
  const response = await http().post('/api/auth/register').send({
    fullName: ' New Owner ', email: 'NEW@example.test ', password: fixture.password, role: 'OWNER',
  }).expect(201);
  expect(response.body).toMatchObject({ fullName: 'New Owner', email: 'new@example.test', role: 'OWNER' });
  expect(response.body).not.toHaveProperty('passwordHash');
  expect((await users.findForLogin('new@example.test'))?.passwordHash).toMatch(/^scrypt\$/);
});

it('rejects parallel duplicate signup through the persistence uniqueness error', async () => {
  const input = { fullName: 'Other', email: 'duplicate@example.test', password: fixture.password, role: 'CUSTOMER' };
  const result = await Promise.all([http().post('/api/auth/register').send(input),
    http().post('/api/auth/register').send({ ...input, email: 'DUPLICATE@example.test' })]);
  expect(result.map(x => x.status).sort()).toEqual([201, 409]);
});

it('validates public signup and rejects elevated roles and unexpected fields', async () => {
  const base = { fullName: fixture.name, email: fixture.email, password: fixture.password };
  await http().post('/api/auth/register').send({ ...base, role: 'ADMIN' }).expect(400);
  await http().post('/api/auth/register').send({ ...base, role: 'OWNER', isActive: false }).expect(400);
  await http().post('/api/auth/register').send({ ...base, role: 'OWNER', password: 'short' }).expect(400);
  await http().post('/api/auth/register').send({ ...base, role: 'OWNER', password: ' '.repeat(12) }).expect(400);
  await http().post('/api/auth/register').send({ ...base, role: 'OWNER', fullName: '   ' }).expect(400);
  await http().post('/api/auth/register').send({ ...base, role: 'OWNER', email: 'bad-email' }).expect(400);
});

it('signs in and returns only the current account through me', async () => {
  const res = await http().post('/api/auth/login').send({
    email: 'SAMPLE@example.test', password: fixture.password,
  }).expect('Cache-Control', 'no-store').expect(200);
  expect(res.body).toMatchObject({ tokenType: 'Bearer', expiresIn: 1800, user: { id: customer.id } });
  const me = await http().get('/api/auth/me').set('Authorization', 'Bearer ' + res.body.accessToken).expect(200);
  expect(me.body.id).toBe(customer.id);
  expect(me.body).not.toHaveProperty('passwordHash');
});

it('uses the same 401 for incorrect credentials, missing accounts and inactive accounts', async () => {
  const path = '/api/auth/login';
  const wrong = await http().post(path).send({ email: fixture.email, password: 'wrong' }).expect(401);
  const missing = await http().post(path).send({ email: 'missing@example.test', password: fixture.password }).expect(401);
  customer.isActive = false;
  const disabled = await http().post(path).send({ email: fixture.email, password: fixture.password }).expect(401);
  expect(wrong.body).toEqual(missing.body);
  expect(wrong.body).toEqual(disabled.body);
});

it('rejects missing, invalid, expired and wrong-context tokens', async () => {
  await http().get('/api/auth/me').expect(401);
  for (const token of [
    'invalid',
    jwt.sign({ version: customer.tokenVersion }, { subject: customer.id, expiresIn: -10 }),
    jwt.sign({ version: customer.tokenVersion }, { subject: customer.id, audience: 'unrelated-app' }),
    jwt.sign({ version: customer.tokenVersion }, { subject: customer.id, issuer: 'another-issuer' }),
    jwt.sign({ version: customer.tokenVersion }, { subject: customer.id, secret: randomBytes(32) }),
    jwt.sign({}, { subject: 'invalid-id' }),
    jwt.sign({}, { subject: randomUUID() }),
  ]) {
    await http().get('/api/auth/me').set('Authorization', 'Bearer ' + token).expect(401);
  }
});

it('allows self edits without role, email or other user changes', async () => {
  const server = http();
  const value = auth(customer);
  const route = '/api/users/me';
  const result = await server.patch(route).set('Authorization', value)
    .send({ fullName: ' Changed ', phone: '+970123' }).expect(200);
  expect(result.body).toMatchObject({ fullName: 'Changed', phone: '+970123' });
  expect(owner.fullName).toBe(fixture.name);
  await server.patch(route).set('Authorization', value).send({ role: 'ADMIN' }).expect(400);
  await server.patch(route).set('Authorization', value).send({ email: 'x@example.test' }).expect(400);
  await server.patch(route).set('Authorization', value).send({ id: owner.id, fullName: 'New' }).expect(400);
  await server.patch(route).set('Authorization', value).send({ isActive: true }).expect(400);
  await server.patch(route).set('Authorization', value).send({ passwordHash: 'other' }).expect(400);
  await server.patch(route).set('Authorization', value).send({ fullName: null }).expect(400);
  await server.patch(route).set('Authorization', value).send({ phone: 'invalid' }).expect(400);
  await server.patch(route).set('Authorization', value).send({}).expect(400);
  const cleared = await server.patch(route).set('Authorization', value).send({ phone: null }).expect(200);
  expect(cleared.body).toMatchObject({ fullName: 'Changed', phone: null, role: 'CUSTOMER' });
});

it('requires sign-in for all user routes and ignores roles claimed in a token', async () => {
  await http().get('/api/users').expect(401);
  await http().get('/api/users/' + owner.id).expect(401);
  await http().patch('/api/users/' + owner.id + '/status').send({ isActive: false }).expect(401);
  await http().patch('/api/users/me').send({ fullName: 'Changed' }).expect(401);
  const token = jwt.sign({ role: 'ADMIN', version: customer.tokenVersion }, { subject: customer.id });
  await http().get('/api/users').set('Authorization', 'Bearer ' + token).expect(403);
});

it('enforces admin-only listing and detail server-side, including live role checks', async () => {
  for (const u of [owner, customer]) {
    await http().get('/api/users').set('Authorization', auth(u)).expect(403);
    await http().get('/api/users/' + admin.id).set('Authorization', auth(u)).expect(403);
    await http().patch('/api/users/' + admin.id + '/status').set('Authorization', auth(u)).send({ isActive: false }).expect(403);
  }
  const adminToken = auth(admin);
  const list = await http().get('/api/users?limit=2').set('Authorization', adminToken).expect(200);
  expect(list.body).toMatchObject({ page: 1, limit: 2, total: 3, totalPages: 2 });
  expect(list.body.items).toHaveLength(2);
  expect(list.body.items[0]).not.toHaveProperty('passwordHash');
  const last = await http().get('/api/users?page=2&limit=2').set('Authorization', adminToken).expect(200);
  expect(last.body.items).toHaveLength(1);
  expect(last.body.items[0].id).toBe(owner.id);
  await http().get('/api/users?limit=101').set('Authorization', adminToken).expect(400);
  await http().get('/api/users?page=0').set('Authorization', adminToken).expect(400);
  await http().get('/api/users/bad-id').set('Authorization', adminToken).expect(400);
  await http().get('/api/users/' + customer.id).set('Authorization', adminToken).expect(200);
  await http().get('/api/users/' + randomUUID()).set('Authorization', adminToken).expect(404);
  admin.role = 'OWNER';
  await http().get('/api/users').set('Authorization', adminToken).expect(403);
});

it('deactivation denies the existing token while inactive and cannot disable an admin', async () => {
  const oldToken = auth(owner);
  const adminToken = auth(admin);
  await http().patch('/api/users/' + admin.id + '/status').set('Authorization', adminToken)
    .send({ isActive: false }).expect(403);
  await http().patch('/api/users/' + owner.id + '/status').set('Authorization', adminToken)
    .send({ isActive: 'false' }).expect(400);
  await http().patch('/api/users/' + owner.id + '/status').set('Authorization', adminToken)
    .send({ isActive: false }).expect(200);
  await http().get('/api/auth/me').set('Authorization', oldToken).expect(401);
  await http().patch('/api/users/me').set('Authorization', oldToken).send({ fullName: 'Changed' }).expect(401);
  expect(owner.fullName).toBe(fixture.name);
  await http().patch('/api/users/' + owner.id + '/status').set('Authorization', adminToken)
    .send({ isActive: true }).expect(200);
  await http().get('/api/auth/me').set('Authorization', oldToken).expect(401);
  await http().post('/api/auth/login').send({ email: owner.email, password: fixture.password }).expect(200);
});

it('validates admin filters and ordering', async () => {
  for (const query of ['role=ALL','status=yes','sort=passwordHash','direction=up','search=%20','other=x']) {
    await http().get('/api/users?' + query).set('Authorization', auth(admin)).expect(400);
  }
});

it('limits login attempts per IP and resets the window', async () => {
  const guard = new LoginLimitGuard();
  const context = (ip: string) => ({switchToHttp:()=>({getRequest:()=>({ip})})}) as unknown as import('@nestjs/common').ExecutionContext;
  for(let i=0;i<10;i++) expect(guard.canActivate(context('local'))).toBe(true);
  expect(()=>guard.canActivate(context('local'))).toThrow('Too many');
  expect(guard.canActivate(context('other'))).toBe(true);
  const now = jest.spyOn(Date,'now').mockReturnValue(Date.now()+61000);
  try { expect(guard.canActivate(context('local'))).toBe(true); } finally { now.mockRestore(); }
});
