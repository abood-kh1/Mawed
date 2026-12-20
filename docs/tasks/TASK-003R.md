# TASK-003R — Authentication review

**Local verdict — PASS.** Integration requires owner approval. The review branch task-003r/authentication-stabilization starts at 6582fab by Abd Alrahman Talat Abusalem. The clean main baseline was 3a6e318. Fetch and a second remote check found no newer contributions. Neither branch contained AGENTS.md. The original commit remains in history.

## Review and changes

TASK-003 supplied registration, scrypt, 30-minute JWTs, live account/role checks, safe profile responses, admin controls and Angular sessions. Existing tests covered wrong credentials, duplicates, invalid signatures, expiry, role changes, protected profiles and rejected public ADMIN signup.

The previous integration test logged in again after reactivation. Reusing the earlier token instead produced 200 where 401 was expected. The same PostgreSQL test now receives 401 and a fresh login succeeds.

- e71b87a updates backend/.env.example, src/main.ts, src/config/environment and its spec, src/database/entities.ts, the TokenVersion migration, modules/auth controller, guard, service, DTO, repository and LoginLimitGuard. It extends test/auth.e2e.spec.ts and both integration specs. Account status changes increment a session version in the same SQL statement. Login has an IP limit. Admin filters use bound parameters and allowlisted sorting. UserRepository is an interface with a Nest symbol token.
- 119080b updates frontend/src/app/app.config.ts and features/auth (account.page.ts, auth.page.ts, auth.css, session.ts and both specs). The interceptor scopes bearer headers and centralizes 401 handling. Registration adds confirmation and optional phone. The responsive table supports search, role, status, sorting, paging and feedback.
- Documentation updates cover README, API_CONTRACTS, ARCHITECTURE, COURSE_REQUIREMENTS, DATABASE_DESIGN, IMPLEMENTATION_ROADMAP and this report.

## Local evidence

Node 24.14.1, npm 11.11.0 and Docker Compose with PostgreSQL 17 and MongoDB 8. Baseline tests ran before changes. Counts below represent one complete run at each revision.

| Check | Baseline | Reviewed |
|---|---:|---:|
| Backend npm test | 7 | PASS 8 |
| Backend npm run test:e2e | 13 | PASS 15 |
| Backend npm run test:db | 37 | PASS 37 |
| Frontend npm test -- --watch=false | 8 | PASS 10 |
| Total | 65 | PASS 70 |

- PASS — npm ci --prefer-offline --no-audit --no-fund in both projects using committed locks. No dependency changes during stabilization.
- PASS — npm run build in each project. Backend tsc --noEmit and frontend tsc --noEmit with tsconfig.app.json and tsconfig.spec.json. Angular initial bundle 246.14 kB.
- PASS — npm run migration:run and migration:show showed both migrations applied. Disposable databases exercised reversal and reapplication, constraints, uniqueness and status persistence. The existing development users remained one admin, two owners and two customers. npm run mongo:indexes verified three secondary indexes and counts showed two documents per collection.
- PASS — local Chrome against Angular and Nest with a disposable PostgreSQL database. Signed-out redirect, registration and phone persistence for both public roles, profile saves, sign-in and logout for all roles. Admin paged seven accounts, combined email search, role, status and ordering, deactivated and reactivated a customer and reset filters. Checked horizontal fit at 320, 375 and 1280 pixels. The running login endpoint returned 429 beyond the limit. Browser checks were local and separate from the 70 tests.

## Limits and next steps

Run migrations before starting the upgraded API. Existing JWTs require a new sign-in. Logout clears local memory only. The process-local limiter resets on restart and uses the peer IP. Review proxy settings before deployment. Chrome viewport checks do not cover physical devices. The existing pg deprecation warning remains during schema inspection. No lint script is defined.

See [traceability](../COURSE_REQUIREMENTS.md) and [framework examples](../ARCHITECTURE.md). Account flows demonstrate W06–W09, W13–W15 and W19. F02 still needs owner-specific enforcement. F05 needs live document workflows. F08 covers admin users. Remaining navigation, CRUD, booking, bulk operations, dashboard, preferences, cloud integrations and final deliverables remain open. After review, agree on hall ownership and availability contracts before parallel feature work.
