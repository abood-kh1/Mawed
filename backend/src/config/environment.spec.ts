import { validateEnvironment } from './environment';

const env = {
  JWT_SECRET: '12ab'.repeat(16),
  CORS_ORIGINS: 'http://localhost:4200, https://example.org',
  POSTGRES_URL: 'postgresql://localhost/mawed_db',
  MONGO_URL: 'mongodb://localhost/mawed_nosql',
};

describe('environment', () => {
  it('parses origins and defaults the port', () => {
    expect(validateEnvironment(env)).toMatchObject({
      PORT: 3000,
      CORS_ORIGINS: ['http://localhost:4200', 'https://example.org'],
    });
  });

  it.each([
    ['JWT_SECRET', 'too-short'],
    ['PORT', '65536'],
    ['HOST', 'invalid'],
    ['CORS_ORIGINS', '*'],
    ['CORS_ORIGINS', 'https://example.org/path'],
    ['POSTGRES_URL', 'mongodb://localhost/db'],
    ['MONGO_URL', ''],
  ])('rejects invalid %s (%s)', (key, value) => {
    expect(() => validateEnvironment({ ...env, [key]: value })).toThrow(key);
  });
});
