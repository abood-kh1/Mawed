# TASK-005 — Hall services

Built on task-004/halls (e6862e0). No migration, dependency or environment changes. The existing hall_services table is used as is.

## Implementation

- backend/src/modules/hall-services holds the controller, service, DTOs and repository. HallServicesService receives HallServiceRepository through a symbol.
- Every write resolves the parent hall on the server, takes lockHall in the transaction and compares hall.ownerId with the signed-in user.
- frontend/src/app/features/hall-services holds the owner page at /my-halls/:id/services and its form. My halls links to it. Hall details lists active services for everyone.
- The session interceptor now sends the token to /services/:id and /halls/:id/services/mine only. The public list stays anonymous.

See the [endpoints](../API_CONTRACTS.md).

## Decisions

- DELETE deactivates. Rows are kept because booking_services refers to them.
- Price edits do not touch the prices stored in existing bookings.
- A price of zero is allowed for a free service, matching the database check.
- ADMIN cannot manage services, the same as halls.

## Verification

| Check | Result |
|---|---|
| `npm test` in backend | 8 passed |
| `npm run test:e2e` in backend | 15 passed |
| Integration: auth, halls and hall-services | 18 passed, 7 of them new |
| Frontend tests | 16 passed, 4 of them new |
| Builds | Both passed |

Chrome was run against the API and a temporary PostgreSQL 16 database. An owner signed in, added three services, edited a price and deactivated one. A signed-out visitor saw only the two active services. Another owner got 403 and a signed-out caller got 401. Widths 320, 375 and 1280 had no horizontal overflow.

## Limits

- integration/database.spec.ts needs MongoDB and was not run here. Run `npm run test:db` with Compose before merging.
- The Chrome run used the PostgreSQL modules only, without the MongoDB connection in AppModule.
- Quotes and choosing services in a booking belong to the bookings task.
