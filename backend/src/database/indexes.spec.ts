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
});
