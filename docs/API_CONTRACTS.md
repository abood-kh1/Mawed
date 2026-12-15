# REST API

## Implemented

`GET /api/health` returns HTTP 200 and exactly `{"status":"ok","service":"mawed-backend"}`. This indicates API liveness. It does not probe the databases per request. Swagger UI lives at `/api/docs`, with JSON at `/api/docs-json`. Nest handles errors with statusCode, message and optional error fields.

## Planned JSON routes

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Users

- `GET /api/users`
- `GET /api/users/:id`
- `PATCH /api/users/:id/status`
- `PATCH /api/users/me`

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
