# TASK-007 — Booking management

Branch task-007/bookings started from main at d18a573 after PR #2 merged. See the [API contract](../API_CONTRACTS.md#bookings).

## Try it locally

1. Follow the [setup guide](../../README.md). Use an active hall. Sign in as a customer, open Browse halls and choose View details.
2. Pick a full day and enter a guest count. Check the price, select optional services if available, review the total and submit. Open Bookings to inspect the saved prices or cancel a pending request.
3. Submit two requests for one hall and day. Sign in as that hall's owner and open Bookings. Confirm one and verify the other is rejected. Try rejecting a separate request.
4. Sign in as an admin. Verify all halls are visible in the booking list and only read actions appear. Try a name search, status filter, price sort and paging.

## How it works

- Nest guards check the current account and role. The repository scopes queries by customer or hall owner. Admin access is read-only.
- Quotes, creation and decisions use the existing hall lock. Decisions look up the parent ID and read the booking again after locking. Confirmation rechecks the Gaza date, capacity, active hall, blocks and competing confirmations. One transaction updates the winner and rejects remaining pending requests for that hall and day. The partial unique index remains in place.
- The server uses integer hundredths of an ILS with BigInt. A hall at 100.25, lights at 0.10 and three meals at 2.03 cost 106.44. A quote is informational. Submission reads current prices and saves the hall price, service names, pricing types, quantities, unit prices, subtotals and totals. Later decisions keep those prices.
- No new packages, schema changes or migrations.

## Team dependencies

TASK-005 and TASK-006 APIs were absent on main. The quote reads active HallService rows and returns the available options. Checks use BlockedDate and confirmed Booking rows. No additional management endpoints were added.

After those branches merge, connect the service picker to GET /api/halls/:id/services and show unavailable days using GET /api/halls/:id/availability with the team's final response formats. Keep server checks on submission and confirmation. Verify blocking versus confirmation under the same hall lock. Until then users check availability by selecting a day and requesting a quote.

## Verification

- Nest build and Angular production build passed.
- Backend unit tests 8/8, API tests 15/15, database integration tests 49/49, Angular tests 14/14.
- Six new PostgreSQL API tests cover snapshots, validation, role and record permissions, list queries, transitions and concurrent confirmations. Two simultaneous confirmations produced one 200 and one 409. Of three requests, one was confirmed and two rejected. A different day remained pending.
- Two Angular tests check input limits and invalidation of an old quote after editing.
- Local Chrome with a disposable PostgreSQL database and the running API passed customer booking, blocked date, both service types, saved details, cancellation, paging, owner search, sorting, filtering, rejection, confirmation and admin read-only checks. Layout checks used 320 and 1280 pixel viewports. No physical device test.
- The database suite still emits the existing pg warning about overlapping client queries.
