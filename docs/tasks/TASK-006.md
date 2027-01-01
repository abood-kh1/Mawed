# TASK-006 — Hall availability

Built on main 9ac9c0a. No migration, dependency or environment changes. The existing blocked_dates table and hall lock are used.

## Implementation

- backend/src/modules/availability holds the controller, service, DTOs and repository. AvailabilityService receives AvailabilityRepository through a symbol.
- Block and unblock run in one READ COMMITTED transaction under lockHall, the same lock that booking confirmation takes. The confirmed-booking check and the insert happen inside that lock, so a confirmation and a block of the same day cannot both succeed.
- frontend/src/app/features/availability holds the shared month calendar and the owner page at /my-halls/:id/availability. Visitors can view the public calendar. Customers can pick available days to fill the booking form.
- Owners select individual days or an inclusive range across months. They can add a reason and confirm before closing or reopening dates in one request. The calendar disables past and booked dates. The server checks the full range, including dates outside the displayed month. A dot marks days with pending requests.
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
| `npm run test:db` with PostgreSQL 17 and MongoDB 8 | 82 passed across 7 suites |
| `npm test` in backend | 18 passed |
| `npm run test:e2e` in backend | 15 passed |
| Frontend tests | 45 passed |
| Builds | Both passed |

The new integration tests cover bulk closing and reopening, repeated requests, the full month view, refusal on confirmed bookings, roles and ownership, invalid and past dates, inactive halls and a real lock wait against a concurrent confirmation.

Chrome was run against the API and a temporary PostgreSQL 16 database. An owner closed three days with a reason, saw them marked, reopened one and could not select the booked day. Another owner and a customer got 403. A visitor saw the same days read-only on the hall page. Widths 320, 375 and 1280 had no horizontal overflow.

Two existing frontend specs (hall services and account pages) now also answer the hall page's calendar request.

## Booking form

Changing the date clears the previous quote. The form checks typed dates against the visible month. The API rechecks availability for all dates at quote, submission and confirmation. See the [combined test run](../DEMO.md).
