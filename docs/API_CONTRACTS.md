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

### Halls

| Request | Access and result |
|---|---|
| GET /api/halls | Public, active halls only |
| GET /api/halls/mine | OWNER, all own halls including inactive ones. Registered before the ID route |
| GET /api/halls/:id | Public, 404 for missing or inactive |
| POST /api/halls | OWNER, 201 with the new active hall |
| PATCH /api/halls/:id | Owning OWNER, 200 with updated hall. Send {"isActive":true} to reactivate |
| DELETE /api/halls/:id | Owning OWNER, 200 with inactive hall. Keeps the row and its bookings |

Both lists return `{items,page,limit,total,totalPages}`. Defaults are page 1, limit 6, sort dailyPrice and direction ASC. Page range 1–100000, limit 1–100. Sort by dailyPrice or capacity with ASC or DESC and UUID ascending for ties. Combine search (literal name substring, 1–160), city (exact, 1–100), minCapacity (positive integer), minPrice and maxPrice (non-negative ILS decimals). Text filters ignore case. Bounds are inclusive. Invalid ranges, unknown fields and malformed UUIDs return 400.

Create requires trimmed nonempty name (160), city (100), address (300), capacity (integer 1–2147483647) and dailyPrice (positive decimal string, up to 12 whole digits and two fractional digits, e.g. "950.50"). Optional fields are description, latitude (number −90…90), longitude (number −180…180) and imageUrl (HTTP/HTTPS without credentials). Use null to clear optional values. PATCH accepts a nonempty subset plus optional boolean isActive. Results include id, ownerId, isActive, createdAt and updatedAt. Never submit IDs or timestamps. No user object is joined.

For a photo, POST or PATCH accepts `multipart/form-data` with the usual fields as JSON in `hall` and one file in `photo` (JPG, PNG or WebP, up to 5 MB and 36 megapixels). The server saves the resized WebP with the hall and returns a data URL in `imageUrl`. Omit the image fields on PATCH to keep the photo or send `{"imageUrl":null}` to remove it.

#### Ownership for Hall Services and Availability

Use the same AuthGuard and RolesGuard. Derive the caller ID from CurrentUser. Require OWNER for management and compare hall.ownerId with user.id after acquiring lockHall on the transaction manager. Look up a service's parent hall on the server. For availability changes check the current hall and booking state under that same lock. Return 401 for missing or expired credentials, 403 for other roles or owners and 404 for missing halls. ADMIN has public read access only. Inactive halls stay manageable by their owner. Public child reads must check parent visibility. Hall Services and Availability below follow this contract.

### Hall Services

| Request | Access and result |
|---|---|
| `GET /api/halls/:id/services` | Public, active services of an active hall. 404 for a missing or inactive hall |
| `GET /api/halls/:id/services/mine` | Owning OWNER, `{hall:{id,name,isActive},items}` including inactive services |
| `POST /api/halls/:id/services` | Owning OWNER, 201 with the new active service |
| `PATCH /api/services/:id` | Owning OWNER, 200 with the updated service. Send `{"isActive":true}` to reactivate |
| `DELETE /api/services/:id` | Owning OWNER, 200 with the inactive service. Keeps the row and booking history |

Services are sorted by name then id and are not paged. Create requires trimmed nonempty name (160), price (non-negative decimal string, up to 12 whole digits and two fractional digits) and pricingType (`FIXED` or `PER_GUEST`). Description (1000) is optional and accepts null. PATCH accepts a nonempty subset plus optional boolean isActive. A service cannot move to another hall. Unknown fields and malformed UUIDs return 400.

### Bookings

All routes require a bearer token. Customers see their requests, owners see requests for halls they own and administrators can read all bookings.

| Request | Result |
|---|---|
| GET /api/bookings | 200, scoped list with hall.name and customer.fullName |
| GET /api/bookings/:id | 200, scoped booking with saved service lines. Missing or out of scope returns 404 |
| POST /api/bookings/quote | CUSTOMER, 200 with current price and active options. Does not reserve the day |
| POST /api/bookings | CUSTOMER, 201 with a PENDING booking and saved prices |
| PATCH /api/bookings/:id/confirm | Owning OWNER, confirms and rejects pending rivals in the same transaction |
| PATCH /api/bookings/:id/reject | Owning OWNER, rejects a pending request |
| PATCH /api/bookings/:id/cancel | Requesting CUSTOMER, cancels a pending request |

Both POST routes take `{hallId, bookingDate, guestCount, serviceIds?}`. Use UUIDs, a YYYY-MM-DD date in Asia/Gaza, a positive integer within capacity and an optional array of distinct active service IDs from that hall. Omit prices, status and user IDs. The server recomputes at submission, so a quote can change before saving.

The quote includes hallPrice, servicesTotal, totalPrice (ILS decimal strings), options (id, name, pricingType, price) and services (hallServiceId, serviceName, pricingType, quantity, unitPrice, subtotal). FIXED uses one unit and PER_GUEST uses guestCount. Stored amounts stay unchanged on confirmation.

List responses use `{items,page,limit,total,totalPages}`. Search by literal case-insensitive hall or customer name with search (1–160 characters). Filter by status (PENDING, CONFIRMED, REJECTED, CANCELLED). Sort by createdAt (default), bookingDate or totalPrice, with direction DESC (default) or ASC then id ASC. Page defaults to 1 (1–100000) and limit to 6 (1–100).

PATCH actions need no body and return the updated booking (200). Invalid input, past dates, excess capacity and invalid services return 400. Wrong role or ownership on writes returns 403. Missing records return 404. Inactive halls, blocked or confirmed days and changes to non-pending bookings return 409.

### Dashboard and Reports

All three GET routes require a bearer token. Missing or invalid sessions return 401.

- `/api/dashboard` returns totalBookings, counts (PENDING, CONFIRMED, CANCELLED, REJECTED) and recent (up to five booking list rows ordered by creation time descending then ID ascending). Customers see their requests. Owners see bookings for their halls and receive totalHalls and activeHalls. Admins see all bookings and receive totalHalls, totalUsers, owners and customers. Counts include inactive records unless explicitly labelled active.
- `/api/reports/bookings` returns an array of booking list rows ordered by booking date descending then ID ascending. Owners see their halls only. Admins see all. Customers receive 403 on both report routes.
- `/api/reports/bookings/export` returns the same selection as a UTF-8 CSV attachment named bookings.csv with date, hall, customer, guests, status and total ILS. A header is included for empty results.

Both reports accept optional from and to (inclusive YYYY-MM-DD booking dates) and status (one of the four uppercase values). Invalid filters, reversed dates and extra parameters return 400.

### Notifications and Preferences

All routes require authentication (401 without a valid active session). Each uses the current user ID from the guard. Success returns 200.

- GET /api/preferences returns theme (light or dark), language (ar or en) and emailNotifications (boolean). Creates defaults light, ar and true on first access.
- PATCH /api/preferences accepts a nonempty subset of those fields and returns the saved settings. Invalid values, nulls and extra fields including userId return 400. TASK-010 checks this setting before sending decision emails.
- GET /api/notifications returns {items, unreadCount}, newest first. Items include _id, type, title, message, isRead, createdAt and optional data. BOOKING_CONFIRMED and BOOKING_REJECTED carry data.bookingId.
- PATCH /api/notifications/read-all marks unread items for the caller and returns {updated} with the modified count.
- PATCH /api/notifications/:id/read marks one item and returns it. Malformed ObjectId returns 400. Missing or foreign records return 404. Both read actions need no request body.

### Integrations

GET /api/integrations/geocode?q=Hebron requires an OWNER bearer token (401 without authentication, 403 for other roles). Pass a trimmed city or address of 2–200 characters containing a letter and no control characters. Invalid or extra fields return 400. The server forwards text to Geoapify and returns a JSON array of up to five objects with name, formattedAddress, latitude and longitude. No matches returns an empty array. Missing configuration returns 503, provider or invalid response 502 and timeout 504. Search does not modify a hall. Save selected coordinates through the existing hall routes.

Resend has no client-facing endpoint. Confirmation and rejection can trigger localized email after commit. Existing booking responses are unchanged. See [setup and checks](tasks/TASK-010.md).

### Availability

| Request | Access and result |
|---|---|
| `GET /api/halls/:id/availability?month=YYYY-MM` | Public, active halls only (404 otherwise). One entry per day of the month |
| `GET /api/halls/:id/availability/mine?month=YYYY-MM` | Owning OWNER, also for inactive halls. Adds `hall`, each closed day's `reason` and `pendingRequests: true` where requests wait |
| `POST /api/halls/:id/availability/block` | Owning OWNER, 200 with `{blocked, alreadyBlocked}` |
| `POST /api/halls/:id/availability/unblock` | Owning OWNER, 200 with `{unblocked, notBlocked}` |

The month defaults to the current month in Asia/Gaza. Responses carry `month`, `today` and `days` of `{date, status}` where status is `AVAILABLE`, `BLOCKED`, `BOOKED` (a confirmed booking) or `PAST`. A confirmed booking wins over a closed day, and past days always show `PAST` or `BOOKED`.

Both POST routes take `{dates}`: 1–62 distinct real `YYYY-MM-DD` days from today on. Block also accepts an optional `reason` (300 characters). Each call runs in one transaction under the hall lock. If any day has a confirmed booking, block returns 409 with `message` and `dates` and closes nothing. Closing a day that has only pending requests is allowed: they stay pending, but confirmation of a closed day returns 409. Repeating a block or unblock is harmless and is reported in the second list. Invalid, past or extra fields return 400.

## Planned JSON routes

Keep static routes before parameterized ID routes.

Finalize the remaining planned DTOs before implementing each module.

## Google sign-in and password recovery (TASK-014)

All routes below use the /api/auth prefix.

| Method and path | Request | Result |
| --- | --- | --- |
| GET /google/config | Public | Public Google clientId or null |
| POST /google | Google credential and optional CUSTOMER or OWNER role for registration | 200 Mawed bearer session |
| POST /google/link | Current Mawed bearer and matching Google credential | 200 Mawed session |
| POST /forgot-password | email | 202 accepted for active, unknown and disabled accounts when configured |
| POST /reset-password | token and password (12–128 characters) | 200 changed, 400 for invalid or expired links |

Google Identity Services provides the ID token. The server validates it with google-auth-library and accepts verified Gmail and Workspace identities. A new identity must select its role on /register. Existing password accounts must link Google from /account while signed in. A matching email alone never signs in an unlinked account.

Recovery links use /reset-password#TOKEN on the configured frontend origin. The frontend removes the fragment after reading it. Only the SHA-256 digest is stored. A newer link replaces the previous one after a one-minute cooldown. Successful reset invalidates earlier sessions and consumes the link atomically. The link expires in 15 minutes. Recovery is user-requested security mail, independent of booking email preferences.
