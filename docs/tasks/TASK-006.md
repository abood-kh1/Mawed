# TASK-006 — Hall availability

Built on main 9ac9c0a. No migration, dependency or environment changes. The existing blocked_dates table and hall lock are used.

## Implementation

- backend/src/modules/availability holds the controller, service, DTOs and repository. AvailabilityService receives AvailabilityRepository through a symbol.
- Block and unblock run in one READ COMMITTED transaction under lockHall, the same lock that booking confirmation takes. The confirmed-booking check and the insert happen inside that lock, so a confirmation and a block of the same day cannot both succeed.
- frontend/src/app/features/availability holds the reusable month calendar, the owner page at /my-halls/:id/availability and a read-only calendar on the public hall page. My halls links to the owner page.
- Owners select several days, add an optional reason and confirm before closing or reopening them in one request. Past and booked days cannot be selected. A dot marks days with pending requests.
- The session interceptor sends the token to /halls/:id/availability/mine. The public calendar stays anonymous.
- Arabic labels were added to the shared translations.

See the [endpoints](../API_CONTRACTS.md#availability).

## Decisions

- Bulk operations are all or nothing: one confirmed booking in the list cancels the whole block.
- Closing a day leaves its pending requests pending. Confirmation already rejects closed days, so the owner can still reject them and customers can cancel them.
- 62 days per request, about two months.
- ADMIN has public read access only, the same as halls and services.

## Verification

| Check | Result |
|---|---|
| Integration: availability, hall-services, halls and auth on PostgreSQL | 31 passed, 8 of them new |
| `npm test` in backend | 18 passed |
| `npm run test:e2e` in backend | 15 passed |
| Frontend tests | 38 passed, 4 of them new |
| Builds | Both passed |

The new integration tests cover bulk closing and reopening, repeated requests, the full month view, refusal on confirmed bookings, roles and ownership, invalid and past dates, inactive halls and a real lock wait against a concurrent confirmation.

Chrome was run against the API and a temporary PostgreSQL 16 database. An owner closed three days with a reason, saw them marked, reopened one and could not select the booked day. Another owner and a customer got 403. A visitor saw the same days read-only on the hall page. Widths 320, 375 and 1280 had no horizontal overflow.

Two existing frontend specs (hall services and account pages) now also answer the hall page's calendar request.

## Limits

- bookings and dashboard integration specs need MongoDB and were not run here. Run `npm run test:db` with Compose before merging.
- The booking form does not yet grey out closed days. It still learns availability from the quote.
