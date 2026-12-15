# Mawed (موعد)

Project name: Mawed (موعد)

Project type: Cloud-based Wedding Hall Booking Management System.

This is an academic project for the Software Development Frameworks course (SDEV 3308 / MOBC 4314).

The system enables customers to discover wedding halls, check availability, calculate booking prices, and submit booking requests. Hall owners manage their halls, services, availability, and bookings. Administrators manage users and monitor the platform.

This is intentionally a simplified application, not a large commercial marketplace.

## Approved scope for later releases
The system has exactly three roles:

- CUSTOMER
- OWNER
- ADMIN

Core functional modules:

1. Dashboard.
2. Halls.
3. Bookings.
4. Availability.
5. Hall Services.
6. Users.
7. Settings.

Additional supporting modules:

- Authentication.
- Notifications.
- Preferences.
- Reports.
- External integrations.

The system must remain a simple application.

### Out of Scope

Do not introduce:

- Hourly bookings.
- Multiple booking periods within one day.
- Payment gateways.
- Subscriptions.
- Real-time chat.
- WebSockets.
- AI assistants.
- Native mobile applications.
- Microservices.
- Kubernetes.
- Kafka.
- Redis without an approved requirement.
- Complex financial management.
- Generic enterprise abstractions.
- Nx or Turborepo.

## Provisional integrations

Booking status email (provisionally Resend) and inbound geocoding for hall locations require provider approval. No accounts or keys are configured.

Only the shell, health flow and infrastructure are in TASK-001.
