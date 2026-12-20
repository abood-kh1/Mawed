# TASK-003 — Authentication and accounts

17 December 2026 · `task-003/authentication` · local checks

Customers and hall owners can register, sign in, edit their own name and phone, and sign out. Admins can view users and change the active status of non-admin accounts. The API checks the current role and active flag in PostgreSQL on every protected request. See [routes](../API_CONTRACTS.md) and [setup](../../README.md).

## Test results

Node 24.20.0, npm 11.19.0 and Chrome 158 on Windows. The backend manifest and lockfile include `@nestjs/jwt` 11.0.2. Both applications built successfully.

| Check | Result |
|---|---|
| Backend `npm test` | 7 passed, including JWT configuration validation |
| Backend `npm run test:e2e` | 13 passed with isolated Nest modules. Covered validation, duplicate registration, token checks, profile access and admin restrictions |
| Backend `npm run test:db` | 37 passed in temporary local databases, including 5 authentication cases. A role change took effect on the next request with the same token |
| Backend `tsc --noEmit` and `npm run build` | Passed. Output in `dist/main.js` |
| Frontend `npm test -- --watch=false` | 8 passed. Covered health, registration, redirects, profile updates, session loss and admin controls |
| Frontend `npm run build` | Passed. Initial bundle 245.19 kB |

Compose configuration passed validation. Image pulls failed with network errors, so the checks used fresh native PostgreSQL 17.6 and MongoDB 8.0.40 instances on 127.0.0.1 ports 5433 and 27018. Both used private credentials and separate data directories.

- `migration:show` listed Initial1797505287759 as pending. After `migration:run`, it showed `[X] 1`. `mongo:indexes` verified the three secondary indexes.
- Two development seed runs left 5 users with distinct hashes, 3 halls, 6 services, 3 bookings, 3 booking services and 3 blocked dates. Each MongoDB collection held 2 documents.
- The running API returned 200 for health. OpenAPI listed 8 paths, including 5 protected operations. All three seeded roles signed in. Direct requests returned 401 without valid authentication, 403 for both non-admin roles on user management, 400 for public admin registration and 409 for a duplicate email. Admin detail, pagination, protected admin status, invalid IDs and unknown users were checked.

## Browser checks

Playwright drove Chrome against Angular and the running API. The home page showed Backend connected. Opening `/account` without a session redirected to `/login`. Both public roles registered. An incorrect password was rejected. A customer saved an Arabic name and phone, revisited the profile, then cleared the phone. Sign-out and reload both required a new sign-in.

In another session the admin paged through accounts and deactivated that customer. The existing session received 401 on save, and a fresh login failed. After reactivation the customer signed in and the denied edit had not been saved. No admin toggle appeared. Checked widths of 320, 375 and 1280 pixels without horizontal overflow.

The first browser attempts timed out on the role selector and a wrong assumption about which page contained the admin. The corrected run passed. After removing only the temporary browser accounts and restarting both databases and applications, the five seed accounts remained. All three roles signed in and out again in Chrome. The 37 database tests passed again.

The database suite still emits the pg overlapping-query deprecation warning seen in [TASK-002](TASK-002.md). No lint script is defined. Tokens expire after 30 minutes. A still-valid token can work again after reactivation. Browser checks used desktop Chrome at different widths.

## Course checklist

Numbers 4–6 refer to the [roadmap](../IMPLEMENTATION_ROADMAP.md). The [requirements](../COURSE_REQUIREMENTS.md) list the full criteria.

| Status | Scope |
|---|---|
| Verified | TASK-001 to TASK-003. Domain, shell, health, SQL constraints, MongoDB schemas and indexes, fixtures, account management, server checks for three roles, user list paging, profile and validation (F01, parts of F02–F05, F08, F10, F12 and F13) |
| Verified | Current Angular and Nest structure, routing, middleware, state, forms, guards, API calls, configuration, dependency injection, repository abstraction and automated tests. Local commits and setup instructions exist (W01–W04, W06–W17, W19, D03–D04) |
| Present, unverified | Compose setup on this machine, the responsive UI on physical phones and production same-origin API routing. Only local development traffic was exercised |
| Missing | Step 4. Halls, Hall Services, Availability and Bookings. Add business CRUD, owner-only changes, customer booking rules, bulk blocking and unblocking, exact ILS quotes, saved price snapshots and atomic confirmation with rejection of competing requests (F02–F07) |
| Missing | Steps 4–5. Search, filters, selectable sorting and paging for business lists. Add reusable navigation and layouts for all seven modules. Users currently lives under My account (F03, F08, W05) |
| Missing | Step 5. Dashboard for each role, Settings, live MongoDB preferences, notifications and activity logs, reports, outbound booking email and inbound geocoding. Make theme, language and email preferences functional (F05, F09, F11, F13) |
| Missing | Steps 5–6. Validate and test remaining workflows, ownership boundaries, concurrency, cloud failures and responsive layouts. Complete manual end-to-end checks, final source review, approved deployment, instructor-template PDF and 5–7 minute demo (F10, F12, W17–W18, D01–D02, D05–D06) |

Next step, pending approval, is TASK-004. Start with halls and test that an owner cannot edit another owner's hall.
