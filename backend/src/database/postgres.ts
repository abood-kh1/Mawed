import type { DataSourceOptions } from 'typeorm';

export function postgresOptions(url: string): DataSourceOptions {
  return {
    type: 'postgres',
    url,
    synchronize: false,
    migrationsRun: false,
    migrations: [__dirname.replaceAll('\\', '/') + '/migrations/*{.ts,.js}'],
  };
}
