# TASK-004 — Hall management

**PASS** on task-004/halls from main 55ac703, the verified TASK-003R merge. No migration, dependency or environment changes.

## Implementation

- cbb49d5 adds backend/src/modules/halls, registers HallsModule and exercises the API in backend/integration/halls.spec.ts.
- f265a51 adds frontend/src/app/features/halls and updates routes, navigation and the session interceptor. The public and owner routes share a results page. HallForm handles creation and editing. HallImage falls back to the existing rings artwork.
- Angular sends validated form values through HttpClient. Protected hall requests use the configured API origin. Nest validates DTOs and checks the live user through AuthGuard and RolesGuard. HallsService receives the HallRepository interface through a symbol. TypeORM queries PostgreSQL using bound values and allowlisted sorting.

## Integration contract

See the [six endpoints and query parameters](../API_CONTRACTS.md#halls). Public GETs return active halls only. GET /api/halls/mine includes inactive records for the authenticated owner. POST sets ownerId from the session. PATCH accepts editable fields and isActive. DELETE sets isActive false. Both mutations lock the hall before checking ownership and updating it. Prices remain decimal strings in ILS. Existing bookings survive deactivation.

Hall Services and Availability can use separate feature folders. Resolve the parent hall server-side, require OWNER for changes, lock the hall in the transaction and compare the caller UUID to hall.ownerId. Public reads require an active parent. Coordinate shared route registration. Future booking writers must recheck activity and capacity under the same lock.

## Verification

| Command or check | Before | After |
|---|---:|---:|
| npm test --prefix backend | 8 | PASS 8 |
| npm run test:e2e --prefix backend | 15 | PASS 15 |
| npm run test:db --prefix backend | 37 | PASS 43 |
| npm test --prefix frontend -- --watch=false | 10 | PASS 12 |
| Total | 70 | PASS 78 |

- PASS — npm run build in backend and frontend. Angular initial bundle 248.65 kB.
- PASS — six new Nest/Supertest tests used a disposable PostgreSQL database. Cases cover public visibility, authenticated creation, ownership, admin/customer restrictions, validation, numeric filtering, sorting, paging and booking retention. Two Angular tests cover form validation and editing without protected fields.
- PASS — Chrome and the running API with a separate temporary PostgreSQL database. Browsed seven halls across two pages, combined filters, sorted, opened details, followed the sign-in guard, created and edited a hall, cancelled then confirmed deactivation, checked a second public session and reactivated. The first Next click timed out. Two subsequent complete runs passed. Checked widths 320, 375 and 1280 in browser emulation. Development GET /api/halls returned the three original seed halls afterward.

## Limits

The existing pg deprecation warning remains. No physical phones or external deployment tested. Images use optional URLs. Booking, services, availability, bulk operations, navigation for unfinished modules and other [course requirements](../COURSE_REQUIREMENTS.md) remain open.
