# TASK-009 — Dashboard and reports

Started from c778536 after PR #3 merged. No dependency, database or migration changes.

Open My account → Dashboard. The four status counts come from PostgreSQL GROUP BY over the same visible bookings as the booking list. Their sum gives the total. The newest five requests appear below the counts.

- Customers see only their requests.
- Owners see their halls, active hall count and requests for those halls.
- Administrators see all requests and halls, plus account counts including inactive users.

Owners and admins can choose an inclusive event date range and status. Run report uses the same Angular table as recent bookings. Export CSV downloads the matching rows. Reports load all matching rows in memory for the course dataset. See [API contracts](../API_CONTRACTS.md#dashboard-and-reports).

## Checks

Both production builds passed. Backend unit tests 8/8, API tests 15/15, database integration 54/54 and Angular 14/14 passed. Five new PostgreSQL tests cover customer isolation, owner counts, admin totals, filtered JSON and CSV including escaping, and invalid queries. The existing pg overlapping query deprecation warning remains.

Chrome checks used disposable PostgreSQL data, a customer, two owners and an admin. Verified totals, customer report visibility, inclusive date and status filters, downloaded file contents and an empty second owner report. Checked page width at 320 and 1280 pixels. No physical device test.
