# TASK-001 — Project initialization and foundation

15 December 2026 · SDEV 3308 / MOBC 4314

## Scope and environment

The existing Windows Git repository on master had no files, commits or remotes. Node 24.14.1, npm 11.11.0 and Git 2.53.0.windows.1 were available. PostgreSQL 18 was already listening on 5432. Docker Desktop was initially offline. Compose uses loopback ports 5433 and 27018 to isolate local development.

The implementation adds the Angular shell and health client, Nest health module and cross-cutting configuration, TypeORM DataSource, Mongoose connection, optional Compose services, tests and planning documents. See [architecture](../ARCHITECTURE.md) and [the repository guide](../../README.md).

## Version decisions

- [Angular compatibility](https://angular.dev/reference/versions) lists Angular 21 with Node ^24.0.0, TypeScript 5.9 and RxJS 7. Angular 22 requires a newer Node 24 patch. Angular core 21.2.27, CLI/build 21.2.33, TypeScript 5.9.3 and RxJS 7.8.2 keep the installed runtime. Angular TestBed uses Vitest 4.1.12 and jsdom 28.1.0.
- Nest core/common/platform-express/testing 11.2.13 (Node >=20 per npm engine metadata), CLI 11.0.24, Config 4.0.4 and Swagger 11.4.8 share a compatible stable dependency graph. Nest's HTTP adapter is internal. Validation uses class-validator 0.14.4 and class-transformer 0.5.1.
- Nest TypeORM 11.0.3 with TypeORM 0.3.31 and pg 8.23.1 supports explicit DataSource migrations. Nest Mongoose 11.0.4 with Mongoose 8.24.14 provides the document connection. The server shares TypeScript and RxJS versions with Angular.
- Jest 30.5.2, ts-jest 29.4.15 and Supertest 7.3.2 cover configuration and HTTP tests. Both npm lockfiles pin the resolved trees. npm reported transitive glob and node-abort-controller deprecations.

## Verification

| Check | Result | Evidence |
|---|---|---|
| Environment | PASS | node -v, npm -v, git --version, git status, npm view |
| Installs | PASS | npm install in each app, npm ls --depth=0 and npm ci --dry-run in both |
| Angular production build | PASS | npm run build, 213.37 kB initial bundle |
| Nest production build | PASS | npm run build produced dist/main.js |
| Backend unit | PASS | npm test, 6/6 configuration cases |
| API | PASS | npm run test:e2e, 3/3 isolated Nest/Supertest cases for response, CORS and prefix |
| Frontend | PASS | npm test -- --watch=false, 2/2 Angular HTTP testing cases for progress, success, failure and retry |
| Lint | NOT RUN | Neither package defines a lint target |
| Compose config | PASS | docker compose --env-file backend/.env config --quiet |
| Git hygiene | PASS | git check-ignore matched local env and generated files. Both package-lock.json files tracked |
| Offline UI | PASS | Chrome showed Backend unavailable and Try again while port 3000 refused connections |
| Database startup | PASS | Docker Engine 29.10.1 and Compose 5.8.1. Both containers running with separate named volumes |
| PostgreSQL | PASS | npm run typeorm -- query 'SELECT current_database() AS db, 1 AS ok' returned mawed_db and 1 |
| MongoDB | PASS | Authenticated Mongoose connection to mawed_nosql returned ok 1 for ping |
| Real API | PASS | npm start after build, GET /api/health returned HTTP 200 and the exact two fields. Swagger UI returned 200 and OpenAPI listed only /api/health |
| Browser integration | PASS | npm start in frontend, Chrome at 375 × 812. Try again issued real GET /api/health (200). Nest logged 200 in 4 ms. Angular displayed Backend connected |
| README scripts | PASS | Compared npm run listings and Angular targets with README and ran both builds, tests and start scripts |

Docker Desktop stopped during the first image extraction. Restarting it and pulling one image at a time resolved the failure. The Nest middleware now uses a named wildcard, removing a startup warning. API liveness does not track database changes after startup.

## Boundaries

See [course traceability](../COURSE_REQUIREMENTS.md). All business features, data constraints, authorization, cloud integrations, deployment, the final academic report and demonstration remain pending. No remote push was made. The next proposed task is TASK-002, subject to explicit approval.
