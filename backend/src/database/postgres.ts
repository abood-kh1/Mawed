import { entities } from './entities';
import type { DataSourceOptions } from 'typeorm';

export function postgresOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    entities,
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    synchronize: false,
    migrationsRun: false,
    migrations: [__dirname.replaceAll('\\', '/') + '/migrations/*{.ts,.js}'],
  };
}
