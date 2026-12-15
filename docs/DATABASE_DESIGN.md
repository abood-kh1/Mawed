# Planned data model

TASK-001 connects both drivers. TASK-002 will define tables, schemas, indexes, constraints and migrations.

## PostgreSQL: mawed_db

Six planned tables:

- **users** — `id`, `full_name`, `email`, `password_hash`, `phone`, `role`, `is_active`, `created_at`, `updated_at`

- **halls** — `id`, `owner_id`, `name`, `description`, `city`, `address`, `latitude`, `longitude`, `capacity`, `daily_price`, `image_url`, `is_active`, `created_at`, `updated_at`

- **hall_services** — `id`, `hall_id`, `name`, `description`, `price`, `pricing_type`, `is_active`, `created_at`, `updated_at`

- **bookings** — `id`, `hall_id`, `customer_id`, `booking_date`, `guest_count`, `hall_price`, `services_total`, `total_price`, `status`, `notes`, `created_at`, `updated_at`

- **booking_services** — `id`, `booking_id`, `hall_service_id`, `service_name`, `pricing_type`, `unit_price`, `quantity`, `subtotal`

- **blocked_dates** — `id`, `hall_id`, `blocked_date`, `reason`, `created_at`

Use UUID identifiers.

Future implementation must include:

- Appropriate foreign keys.
- Database-level check constraints.
- Unique normalized user emails.
- Unique hall/date combinations for blocked dates.
- Unique booking/service combinations.
- Partial unique index preventing multiple confirmed bookings per hall and date.
- Transaction-safe booking confirmation.
- Consistent hall-level locking for conflicting booking and availability operations.
- Historical pricing snapshots.
- Explicit TypeORM migrations.

Never enable automatic schema synchronization in production.

## MongoDB: mawed_nosql

Three planned collections:

- **user_preferences** — `userId`, `theme`, `language`, `emailNotifications`, `updatedAt`

- **notifications** — `userId`, `type`, `title`, `message`, `data`, `isRead`, `createdAt`

- **activity_logs** — `userId`, `action`, `entityType`, `entityId`, `metadata`, `createdAt`

PostgreSQL is the source of truth for business data.

MongoDB supports document-oriented auxiliary functionality.

Do not duplicate complete relational business entities across databases.

Do not introduce distributed transactions.

Failure of a secondary notification operation must not invalidate an already committed business transaction.
