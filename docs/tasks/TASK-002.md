# TASK-002 — Database foundation

17 December 2026. The baseline was clean at 8f5c2ba with four local commits and both lockfiles. After resuming, Docker and both application servers were offline. Existing volumes were restarted. The development database initially had no relations. The PostgreSQL service on port 5432 was left untouched.

Implementation 94dde44 adds backend/src/database entities, initial migration, schemas, index command, lock helper and seed. It registers providers in AppModule, updates npm scripts and TypeScript configuration and adds integration/database.spec.ts. No dependencies or API routes changed. See the [ERD and responsibility boundaries](../DATABASE_DESIGN.md), [architecture](../ARCHITECTURE.md), [setup](../../README.md) and [course mapping](../COURSE_REQUIREMENTS.md).

## Executed checks

| Verification | Result | Evidence |
|---|---|---|
| Baseline | PASS | git status -sb, git log, docker compose --env-file backend/.env up -d and ps |
| PostgreSQL CLI rehearsal | PASS | Generated Initial1797505287759 in a random local database. Corrected duplicate shared pricing enum DDL after the first transaction rolled back. npm run migration:revert, migration:run and migration:show succeeded. npm run typeorm -- schema:log reported zero changes |
| Development schema | PASS | npm run migration:run and npm run migration:show showed [X] 1 Initial1797505287759. No development rollback |
| MongoDB | PASS | npm run mongo:indexes and listIndexes verified all three secondary indexes |
| Seed | PASS | Ran npm run seed twice under development with an explicit random process-only password. SQL counts were 5 users with distinct scrypt hashes, 3 halls, 6 services, 3 bookings, 3 selections and 3 blocks. Each Mongo collection had 2 documents. Confirmed, pending and rejected dates were 2026-12-31 through 2027-01-02 |
| PostgreSQL tests | PASS | 25 cases in npm run test:db covering migration round trip, schema parity, constraints, dates, snapshots and concurrency |
| MongoDB tests | PASS | 7 cases in the same suite for collections, indexes, UUID and preference validation, uniqueness, defaults and structured metadata |
| Regression | PASS | Backend npm test 6/6, npm run test:e2e 3/3 and frontend npm test -- --watch=false 2/2 |
| Production builds | PASS | npm run build in both applications. Angular initial bundle 213.37 kB |
| Startup | PASS | npm start in each app. After Nest initialized both drivers, GET /api/health returned 200 with status ok and service mawed-backend. OpenAPI listed only this route |

Playwright browser check — PASS. Chrome requests recorded GET /api/health 200 and the screenshot showed Backend connected. The accessibility snapshot command timed out. The screenshot and network checks succeeded independently.

## Interpretation

The unique index rejected one of two simultaneous confirmed inserts with SQLSTATE 23505. pg_blocking_pids showed a second transaction waiting for the first hall lock. Two test-only races in opposite submission orders each persisted exactly one outcome, either confirmation or a block. No production booking flow exists.

TypeORM schema inspection emitted a pg deprecation warning about overlapping queries on one client. Recheck before any pg 9 upgrade. The ephemeral password was discarded and repeat seeds preserve credentials. Database checks and fixtures provide partial F05 and W17 coverage. Real application use, repository interfaces and authorization remain pending. TASK-003 requires approval.
