import { MigrationInterface, QueryRunner } from 'typeorm';

export class AccountAccess1798500000000 implements MigrationInterface {
  async up(query: QueryRunner) {
    await query.query(`ALTER TABLE users
      ADD COLUMN google_sub varchar(255) UNIQUE,
      ADD COLUMN reset_hash varchar(64),
      ADD COLUMN reset_until timestamptz`);
  }

  async down(query: QueryRunner) {
    await query.query('ALTER TABLE users DROP COLUMN google_sub, DROP COLUMN reset_hash, DROP COLUMN reset_until');
  }
}
