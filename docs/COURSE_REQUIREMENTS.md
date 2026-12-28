# Mandatory course requirements

These apply to the completed project. See [TASK-005 evidence](tasks/TASK-005.md) and the [framework examples](ARCHITECTURE.md).

## Functional requirements

| ID | Requirement | TASK-005 status |
|---|---|---|
| F01 | A realistic application domain with identifiable users. | Defined in scope |
| F02 | Authentication and at least three differentiated user roles, enforced server-side. | Implemented — customer accounts, owner-only hall writes and admin-only user management |
| F03 | At least seven meaningful functional modules in the main navigation. | Partial — halls, hall services and account links |
| F04 | Complete CRUD operations for relevant business entities. | Partial — halls and hall services with logical deletion |
| F05 | Meaningful use of both SQL and NoSQL databases. | Partial — schemas, seed and real tests. Application workflows pending |
| F06 | At least two advanced operations, including one bulk operation. | Planned |
| F07 | A meaningful business process involving computation or processing and persistent output. | Planned |
| F08 | Search, filtering, sorting, and pagination. | Implemented for halls and admin users |
| F09 | Two external cloud integrations: one outbound action and one inbound data retrieval. | Planned |
| F10 | Responsive mobile-friendly layouts. | Partial — landing, accounts and halls |
| F11 | A dashboard based on application data. | Planned |
| F12 | Client-side and server-side input validation with useful feedback. | Partial — registration, profile, hall and service forms |
| F13 | A user profile and at least three functional user-level customizations. | Partial — profile edits implemented. Preference workflows pending |

## Framework requirements

| ID | Requirement | TASK-005 status |
|---|---|---|
| W01 | Recommended framework project structure. | Implemented — Angular and Nest modules |
| W02 | Separation of presentation, business logic, data access, and configuration. | Partial — config, persistence and presentation |
| W03 | Routing and parameterized routes. | Implemented — Angular /halls/:id, guarded /my-halls and Nest parameters |
| W04 | Request lifecycle demonstration. | Implemented — health flow |
| W05 | Reusable UI components and layouts. | Partial — shell, reusable hall editor and image component |
| W06 | Local and shared state management. | Implemented — Session and page signals |
| W07 | Form handling and validation. | Implemented — Reactive Forms and DTOs |
| W08 | Structured data-access abstractions. | Implemented for users and halls — PostgreSQL repository and model providers |
| W09 | At least two implemented and consumed API endpoints. | Implemented — health, registration, login, profile and admin calls |
| W10 | At least one middleware component. | Implemented — request logger |
| W11 | Dependency manifests and committed lockfiles. | Implemented — npm manifests and locks |
| W12 | Environment-based configuration. | Implemented — server and Angular environments |
| W13 | Inversion of Control. | Implemented — providers |
| W14 | Constructor Dependency Injection. | Implemented — HealthService and HttpClient |
| W15 | Dependency Inversion through interfaces. | Implemented — UserRepository interface and symbol token |
| W16 | Consistent error handling and logging. | Partial — Nest errors and logging |
| W17 | Automated business logic and API/data tests. | Partial — config, health, database and concurrency tests. Authentication and hall access covered. Booking logic pending |
| W18 | Manual end-to-end workflow testing. | Partial — local browser checks for three roles and hall management. Booking workflow pending |
| W19 | At least three meaningful framework customizations using supported extension points without modifying framework core. | Implemented — custom middleware, guards and Angular interceptor |

## Final deliverables

| ID | Requirement | TASK-005 status |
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
