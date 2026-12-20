import { MigrationInterface, QueryRunner } from 'typeorm';

export class TokenVersion1797700000000 implements MigrationInterface {
  async up(runner: QueryRunner) {
    await runner.query('ALTER TABLE users ADD COLUMN token_version integer NOT NULL DEFAULT 0');
  }
  async down(runner: QueryRunner) {
    await runner.query('ALTER TABLE users DROP COLUMN token_version');
  }
}
