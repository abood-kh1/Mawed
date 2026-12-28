# Mandatory course requirements

These apply to the completed project. See [TASK-008 evidence](tasks/TASK-008.md) and [dashboard evidence](tasks/TASK-009.md) and the [framework examples](ARCHITECTURE.md).

## Functional requirements

| ID | Requirement | Current status |
|---|---|---|
| F01 | A realistic application domain with identifiable users. | Defined in scope |
| F02 | Authentication and at least three differentiated user roles, enforced server-side. | Implemented — customer accounts, owner-only hall writes and admin-only user management |
| F03 | At least seven meaningful functional modules in the main navigation. | Partial — halls, bookings, dashboard, account, settings and notifications |
| F04 | Complete CRUD operations for relevant business entities. | Partial — halls with logical deletion |
| F05 | Meaningful use of both SQL and NoSQL databases. | Implemented — PostgreSQL bookings and MongoDB settings and decision notifications |
| F06 | At least two advanced operations, including one bulk operation. | Partial — confirmation rejects competing requests in bulk. Availability management pending |
| F07 | A meaningful business process involving computation or processing and persistent output. | Implemented — full-day pricing and saved booking snapshots |
| F08 | Search, filtering, sorting, and pagination. | Implemented for bookings, halls and admin users |
| F09 | Two external cloud integrations: one outbound action and one inbound data retrieval. | Implemented — [live verification](tasks/TASK-010.md) of Resend test email acceptance and Geoapify location retrieval. |
| F10 | Responsive mobile-friendly layouts. | Partial — landing, accounts, halls, bookings and dashboard |
| F11 | A dashboard based on application data. | Implemented — role-specific PostgreSQL aggregates, recent requests and filtered booking reports with CSV export |
| F12 | Client-side and server-side input validation with useful feedback. | Partial — registration, profile, hall and booking forms |
| F13 | A user profile and at least three functional user-level customizations. | Implemented — profile edits, theme, language and email preference. Decision email uses the stored preference |

## Framework requirements

| ID | Requirement | Current status |
|---|---|---|
| W01 | Recommended framework project structure. | Implemented — Angular and Nest modules |
| W02 | Separation of presentation, business logic, data access, and configuration. | Partial — config, persistence and presentation |
| W03 | Routing and parameterized routes. | Implemented — Angular /halls/:id, guarded /my-halls and Nest parameters |
| W04 | Request lifecycle demonstration. | Implemented — health flow |
| W05 | Reusable UI components and layouts. | Partial — shell, reusable hall editor, image component and shared booking table |
| W06 | Local and shared state management. | Implemented — Session and page signals |
| W07 | Form handling and validation. | Implemented — Reactive Forms and DTOs |
| W08 | Structured data-access abstractions. | Implemented for users, halls and bookings — PostgreSQL repository and model providers |
| W09 | At least two implemented and consumed API endpoints. | Implemented — health, registration, login, profile, admin, dashboard and report calls |
| W10 | At least one middleware component. | Implemented — request logger |
| W11 | Dependency manifests and committed lockfiles. | Implemented — npm manifests and locks |
| W12 | Environment-based configuration. | Implemented — server and Angular environments |
| W13 | Inversion of Control. | Implemented — providers |
| W14 | Constructor Dependency Injection. | Implemented — HealthService and HttpClient |
| W15 | Dependency Inversion through interfaces. | Implemented — UserRepository interface and symbol token |
| W16 | Consistent error handling and logging. | Partial — Nest errors and logging |
| W17 | Automated business logic and API/data tests. | Partial — config, health, database and concurrency tests. Authentication and hall access covered. Booking pricing, permissions and concurrent confirmations covered. MongoDB preferences and inbox isolation tested |
| W18 | Manual end-to-end workflow testing. | Partial — local browser checks for three roles and hall management. Booking, dashboard, CSV, settings and notification workflows verified in Chrome |
| W19 | At least three meaningful framework customizations using supported extension points without modifying framework core. | Implemented — custom middleware, guards and Angular interceptor |

## Final deliverables

| ID | Requirement | Current status |
|---|---|---|
| D01 | Publicly deployed cloud application. | Planned |
| D02 | Complete source-code repository. | Partial — local foundation |
| D03 | Meaningful Git commit history. | Started |
| D04 | README with setup and execution instructions. | Implemented — foundation setup |
| D05 | PDF project report following the instructor's template. | Planned |
| D06 | Demonstration video lasting 5–7 minutes. | Planned |

## Prohibited technologies

Do not use:

- ASP.NET Core.
- Laravel.
- Flask.
- Bootstrap.
- Tailwind CSS.
- jQuery.
- WordPress or prebuilt CMS platforms.
- No-code or low-code application builders.
- React, Vue.js, or Express.js as standalone application frameworks.

NestJS may use its supported HTTP adapter internally.

Plain CSS is permitted as Angular styling; do not build a standalone vanilla HTML/CSS/JavaScript application.

The owner reports that the instructor subsequently permitted AI assistance despite the original written restriction. This clarification has not been independently verified.
