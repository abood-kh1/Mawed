# Mawed persistence model

PostgreSQL 17 is authoritative. Initial1797505287759 creates six domain tables in mawed_db. TypeORM maintains a separate migrations ledger.

## Relationships

Each child has exactly one parent per foreign key. Each parent can have zero or more children. All seven foreign keys restrict deletion.

```mermaid
erDiagram
    users ||--o{ halls : owns
    users ||--o{ bookings : requests
    halls ||--o{ hall_services : offers
    halls ||--o{ bookings : receives
    halls ||--o{ blocked_dates : closes
    bookings ||--o{ booking_services : includes
    hall_services ||--o{ booking_services : snapshots
    users {
        uuid id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        int token_version
        varchar phone
        user_role role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    halls {
        uuid id PK
        uuid owner_id FK
        varchar name
        text description
        varchar city
        varchar address
        float8 latitude
        float8 longitude
        int capacity
        numeric daily_price
        text image_url
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    hall_services {
        uuid id PK
        uuid hall_id FK
        varchar name
        text description
        numeric price
        pricing_type pricing_type
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    bookings {
        uuid id PK
        uuid hall_id FK
        uuid customer_id FK
        date booking_date
        int guest_count
        numeric hall_price
        numeric services_total
        numeric total_price
        booking_status status
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
    booking_services {
        uuid id PK
        uuid booking_id FK
        uuid hall_service_id FK
        varchar service_name
        pricing_type pricing_type
        numeric unit_price
        int quantity
        numeric subtotal
    }
    blocked_dates {
        uuid id PK
        uuid hall_id FK
        date blocked_date
        text reason
        timestamptz created_at
    }
```

The TokenVersion1797700000000 migration adds users.token_version with default 0. The status update increments it atomically on a change. Use the repository for account state changes. Direct SQL updates bypass this logic.

## SQL guarantees

- UUID keys use gen_random_uuid(). Timestamps default to now(). TypeORM manages updates. Active flags default to true. Nullable fields are phone, descriptions, coordinates, image URL, notes and reason.
- Users have CUSTOMER, OWNER or ADMIN roles. TypeORM trims and lowercases email. PostgreSQL checks canonical lowercase trimmed storage and uniqueness. Hashes are excluded from default queries, JSON and class-transformer serialization. Raw queries and explicit selections still need care. Only application writers can guarantee a real hash.
- Halls index owner and city separately. Capacity and daily price must be positive. Latitude and longitude are bounded by ±90 and ±180 respectively. Services index hall_id and use FIXED or PER_GUEST.
- Bookings index customer and (hall_id, booking_date). Status defaults to PENDING. Only CONFIRMED rows participate in the partial unique index uq_confirmed_hall_booking on the same pair. PENDING, CANCELLED and REJECTED do not reserve a day. Guest count is positive.
- Booking services uniquely pair booking and service and separately index hall_service_id. Quantities are positive with exactly one for FIXED. Blocked dates uniquely pair hall and date.
- ILS amounts use NUMERIC(14,2) and decimal strings at TypeORM boundaries. Checks exclude negative values and NaN. SQL enforces total_price = hall_price + services_total and subtotal = unit_price × quantity. Service names, pricing types and amounts are copied snapshots independent of later catalogue edits. Future calculations require exact decimal or integer minor units.
- Dates are DATE values mapped to YYYY-MM-DD strings. Use Asia/Gaza to determine today without converting booking days to UTC. Historical rows remain valid.

## Transaction protocol and application responsibilities

1. Start a READ COMMITTED transaction. Use its EntityManager exclusively. Call lockHall(manager, id) before reading or writing conflicting state. It takes SELECT FOR UPDATE on the hall. Lock multiple halls by ascending UUID before child rows, then process dates in ascending order.
2. Re-read current state after acquiring the lock. Validate ownership and roles, active flags, date, capacity, competing confirmations and blocks. Apply this protocol to creation, confirmation, availability changes and relevant hall edits. Commit all SQL changes together or roll back.
3. The booking module validates status transitions, rejects competing pending requests atomically on confirmation, obtains trusted prices, matches PER_GUEST quantities and sums line items into services_total. It checks service ownership on submission. The two foreign keys prove existence independently. Composite keys would need a redundant hall_id and matching parent constraints. Triggers would add cross-table maintenance on reassignment. Keep the approved junction and disallow or revalidate reassignment in services.
4. The partial index cannot arbitrate between bookings and blocked_dates. Mutual exclusion across tables depends on every writer using this protocol and checking the other table. The booking API concurrency test is in backend/integration/bookings.spec.ts.

## MongoDB auxiliary data

Mongoose validates documents in mawed_nosql. Each document has a MongoDB _id. UUID strings refer to PostgreSQL records.

| Collection | Fields and defaults | Secondary index |
|---|---|---|
| user_preferences | userId, theme (light default or dark), language (ar default or en), emailNotifications (true), updatedAt | unique userId |
| notifications | userId, type, title, message, optional data, isRead (false), createdAt | userId ascending, createdAt descending |
| activity_logs | userId, action, entityType, entityId, optional metadata, createdAt | entityType and entityId ascending, createdAt descending |

Use validated Mongoose writes. Direct database writes can bypass schema validation. Metadata accepts structured objects and rejects common credential keys recursively. Future writers must allowlist fields and values, exclude secrets from text and avoid copying complete relational entities. UUID format checks cannot guarantee existence across stores. Validate references in application code. Commit SQL first and handle secondary failures separately. No distributed transactions or rollback of successful bookings for notification failures.

See [setup and maintenance](../README.md) for migrations, explicit index creation, seed and isolated tests.
