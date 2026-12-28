import { isIP } from 'node:net';

export function databaseUrl(value: unknown, key: 'POSTGRES_URL' | 'MONGO_URL') {
  const protocols =
    key === 'POSTGRES_URL' ? ['postgres:', 'postgresql:'] : ['mongodb:', 'mongodb+srv:'];
  if (typeof value === 'string' && URL.canParse(value)) {
    const url = new URL(value);
    if (key === 'MONGO_URL' && protocols.includes(url.protocol) && url.hostname) {
      if (url.pathname.length <= 1)
        throw Object.assign(new Error('MONGO_URL requires a database name'), {
          code: 'MISSING_DB',
        });
      if (/^%3c(db_password|password|dbpassword)%3e$/i.test(url.password))
        throw Object.assign(new Error('MONGO_URL contains a password placeholder'), {
          code: 'PASSWORD_PLACEHOLDER',
        });
    }
    if (protocols.includes(url.protocol) && url.hostname && url.pathname.length > 1) return value;
  }
  throw new Error(`Invalid ${key}. Provide a connection URL with a database name.`);
}

export function validateEnvironment(env: Record<string, unknown>) {
  const host = String(env.HOST ?? '127.0.0.1');
  if (!isIP(host)) throw new Error('HOST must be an IP address');
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');

  const origins = String(env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim());
  for (const origin of origins) {
    if (
      !URL.canParse(origin) ||
      !/^https?:\/\//.test(origin) ||
      new URL(origin).origin !== origin
    ) {
      throw new Error('CORS_ORIGINS requires comma-separated HTTP(S) origins without paths');
    }
  }
  const jwtSecret = env.JWT_SECRET;
  if (typeof jwtSecret !== 'string' || !/^[a-fA-F0-9]{64}$/.test(jwtSecret)) {
    throw new Error('JWT_SECRET must be 32 random bytes encoded as 64 hex characters');
  }
  return {
    JWT_SECRET: jwtSecret,
    HOST: host,
    PORT: port,
    CORS_ORIGINS: origins,
    POSTGRES_URL: databaseUrl(env.POSTGRES_URL, 'POSTGRES_URL'),
    MONGO_URL: databaseUrl(env.MONGO_URL, 'MONGO_URL'),
  };
}
