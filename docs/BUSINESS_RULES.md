# Approved business rules

TASK-002 enforces the [database constraints](DATABASE_DESIGN.md). [TASK-003](tasks/TASK-003.md) covers access to profiles and account management. TASK-004 implements owner-managed halls and public active listings. TASK-005 implements owner-managed hall services. Booking rules remain planned.

## Users and authorization

- Customers and owners can register.
- Administrators are created through a controlled administrative process.
- Users cannot assign themselves administrative privileges.
- Owners can manage only their own halls.
- Authorization must be enforced by the backend.
- Frontend guards must never be treated as security enforcement.

## Hall management

- Each hall belongs to one owner.
- One owner may manage multiple halls.
- Each hall has a name, description, address, city, capacity, daily price, image URL, and active status.
- Hall capacity and daily price must be positive.
- Inactive halls cannot accept new bookings.
- Historical booking data must not be destroyed by deleting halls.

## Bookings

- Bookings are for a complete calendar day.
- Past dates are not bookable.
- Use Asia/Gaza as the business timezone.
- Store booking dates as date-only values, not UTC-converted timestamps.
- Guest count must not exceed hall capacity.
- Blocked dates cannot accept bookings.
- Multiple pending requests for the same date are allowed.
- Only one confirmed booking per hall per date is allowed.

Booking statuses:

- PENDING
- CONFIRMED
- REJECTED
- CANCELLED

New bookings start as PENDING.

Owners can confirm or reject pending requests for their halls.

Customers can cancel their own pending requests.

When one booking is confirmed, other pending requests for the same hall and date should be rejected atomically under the proposed simplified workflow.

Confirmed booking cancellation and rescheduling are outside the initial scope.

## Pricing

Additional services support:

- FIXED pricing.
- PER_GUEST pricing.

The backend calculates booking prices from trusted database values.

Total price = hall daily price + additional service charges.

Use ILS as the application's currency.

Store historical price snapshots with each booking.

Use precise decimal or integer-minor-unit calculations. Never use unreliable floating-point arithmetic for monetary calculations.

## Availability

Future dates are available by default unless:

- The hall is inactive.
- The date is blocked.
- A confirmed booking exists.

Bulk blocking and unblocking of dates will be implemented in a later task.
