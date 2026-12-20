# REST API

## Implemented

`GET /api/health` returns HTTP 200 and exactly `{"status":"ok","service":"mawed-backend"}`. This indicates API liveness. It does not probe the databases per request. Swagger UI lives at `/api/docs`, with JSON at `/api/docs-json`. Nest handles errors with statusCode, message and optional error fields.

### Authentication

- `POST /api/auth/register` accepts `{fullName,email,password,role,phone?}` (CUSTOMER/OWNER only, 12–128 character nonblank password) and returns the safe user view (201). Email is trimmed and lowercased. Duplicates return 409. The browser checks password confirmation locally. Optional phone follows the profile format.
- `POST /api/auth/login` accepts `{email,password}` and returns `{accessToken,tokenType,expiresIn,user}` (200). Wrong credentials and inactive accounts give the same 401. Login attempts beyond ten per IP per fixed minute window return 429.
- `GET /api/auth/me` returns the current active account. A bearer token alone does not grant access: current role and status come from PostgreSQL for each request.

User views contain `id, fullName, email, phone, role, isActive, createdAt, updatedAt`. No password or hash is returned. Tokens last 1,800 seconds. A status change increments the stored token version. Older or unversioned tokens return 401 even after reactivation. Protected endpoints return 401 for a missing, invalid or expired token or an inactive account, and 403 for insufficient permission.

### Users

- `GET /api/users?page=1&limit=20` (ADMIN) returns `{items,page,limit,total,totalPages}`, newest first with ID as a tie-breaker. Page must be 1–100000 and limit 1–100. The UI requests five per page. Optional query fields are `search` (1–150 trimmed characters, literal case-insensitive name or email substring), `role` (CUSTOMER, OWNER, ADMIN), `status` (active, inactive), `sort` (createdAt, fullName, email) and `direction` (ASC, DESC). Filters combine with AND. Defaults are createdAt DESC then id ASC. Invalid fields return 400. Empty results have zero totalPages.
- `GET /api/users/:id` (ADMIN): safe account view.
- `PATCH /api/users/:id/status` (ADMIN): `{isActive:boolean}`. Cannot change ADMIN status through this route.
- `PATCH /api/users/me` (any active account) accepts `{fullName?,phone?}`. Send at least one field. Names are trimmed to 2–150 characters. Phone accepts digits, spaces, parentheses, hyphens and a leading plus, up to 30 characters. Use `null` to remove it. Credentials, role and status cannot be edited here.

Invalid fields, unexpected properties and malformed IDs return 400. Admin queries for unknown user IDs return 404.

## Planned JSON routes

### Halls

- `GET /api/halls`
- `GET /api/halls/mine`
- `GET /api/halls/:id`
- `POST /api/halls`
- `PATCH /api/halls/:id`
- `DELETE /api/halls/:id`

### Bookings

- `GET /api/bookings`
- `GET /api/bookings/:id`
- `POST /api/bookings/quote`
- `POST /api/bookings`
- `PATCH /api/bookings/:id/confirm`
- `PATCH /api/bookings/:id/reject`
- `PATCH /api/bookings/:id/cancel`

### Hall Services

- `GET /api/halls/:id/services`
- `POST /api/halls/:id/services`
- `PATCH /api/services/:id`
- `DELETE /api/services/:id`

### Availability

- `GET /api/halls/:id/availability`
- `POST /api/halls/:id/availability/block`
- `POST /api/halls/:id/availability/unblock`

### Dashboard and Reports

- `GET /api/dashboard`
- `GET /api/reports/bookings`
- `GET /api/reports/bookings/export`

### Notifications and Preferences

- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/read-all`
- `GET /api/preferences`
- `PATCH /api/preferences`

### Integrations

- `GET /api/integrations/geocode`

Ensure future static routes such as `/halls/mine` cannot be mistakenly handled as parameterized ID routes.

The detailed endpoint authorization and DTO contracts will be finalized before business module implementation.
