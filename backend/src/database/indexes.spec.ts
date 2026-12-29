import { databaseUrl } from '../config/environment';
import { safeFailure } from './indexes';

describe('MongoDB index diagnostics', () => {
  it.each([
    ['mongodb+srv://user:secret@cluster.example/?retryWrites=true', 'MISSING_DB'],
    ['mongodb+srv://user:<db_password>@cluster.example/mawed_nosql', 'PASSWORD_PLACEHOLDER'],
  ])('reports a configuration code for %s', (uri, code) => {
    expect(() => databaseUrl(uri, 'MONGO_URL')).toThrow(expect.objectContaining({ code }));
  });

  it('keeps a valid Atlas URI unchanged', () => {
    const uri = 'mongodb+srv://user:p%40ss@cluster.example/mawed_nosql?retryWrites=true';
    expect(databaseUrl(uri, 'MONGO_URL')).toBe(uri);
  });

  it('reports driver codes without leaking messages or arbitrary names', () => {
    const error = Object.assign(new Error('mongodb://user:secret@host/db'), {
      name: 'MongoServerError',
      code: 8000,
    });
    expect(safeFailure('connect', error)).toBe(
      'MongoDB index initialization failed stage=connect type=MongoServerError code=8000',
    );
    const unsafe = Object.assign(new Error('secret'), { name: 'secret', code: 'secret' });
    expect(safeFailure('createIndexes:notifications', unsafe)).not.toContain('secret');
  });
  it('extracts network codes from a Mongoose topology without printing hosts or credentials', () => {
    const network = Object.assign(new Error('mongodb://user:synthetic-password@private-host/db'), {
      name: 'MongoNetworkError',
      cause: Object.assign(new Error('synthetic-password'), { code: 'ECONNREFUSED' }),
    });
    const topology = { servers: new Map([['private-host:27017', { error: network }]]) };
    const outer = Object.assign(new Error('secret selection message'), {
      name: 'MongooseServerSelectionError',
      reason: topology,
      cause: topology,
    });
    const result = safeFailure('connect', outer);
    expect(result).toContain('type=MongooseServerSelectionError code=ECONNREFUSED');
    expect(result).toContain('Error:ECONNREFUSED');
    expect(result).not.toMatch(/private-host|synthetic-password|secret selection message/);
  });

  it.each(['ENOTFOUND', 'ETIMEDOUT', 'ERR_TLS_CERT_ALTNAME_INVALID'])(
    'preserves the allowed nested driver code %s',
    (code) => {
      const cause = Object.assign(new Error('do not log'), { code });
      const outer = Object.assign(new Error('do not log'), { cause });
      expect(safeFailure('connect', outer)).toContain('code=' + code);
    },
  );

  it('handles circular causes and rejects arbitrary diagnostic identifiers', () => {
    const error = Object.assign(new Error('secret'), {
      name: 'MongoSecretError',
      code: 'secret-value',
    });
    Object.assign(error, { cause: error });
    expect(safeFailure('secret-stage', error)).toBe(
      'MongoDB index initialization failed stage=unknown type=Error code=unknown',
    );
  });

  it('preserves index-operation stage and server authorization code', () => {
    const denied = Object.assign(new Error('secret'), { name: 'MongoServerError', code: 13 });
    expect(safeFailure('createIndexes:notifications', denied)).toBe(
      'MongoDB index initialization failed stage=createIndexes:notifications type=MongoServerError code=13',
    );
  });

});
