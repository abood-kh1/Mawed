# Mandatory course requirements

These apply to the completed project. The tables record the [TASK-002 baseline](tasks/TASK-002.md). See [TASK-003 checks and remaining work](tasks/TASK-003.md) for the current status.

## Functional requirements

| ID | Requirement | TASK-002 status |
|---|---|---|
| F01 | A realistic application domain with identifiable users. | Defined in scope |
| F02 | Authentication and at least three differentiated user roles, enforced server-side. | Role enum only. Enforcement pending |
| F03 | At least seven meaningful functional modules in the main navigation. | Planned |
| F04 | Complete CRUD operations for relevant business entities. | Planned |
| F05 | Meaningful use of both SQL and NoSQL databases. | Partial — schemas, seed and real tests. Application workflows pending |
| F06 | At least two advanced operations, including one bulk operation. | Planned |
| F07 | A meaningful business process involving computation or processing and persistent output. | Planned |
| F08 | Search, filtering, sorting, and pagination. | Planned |
| F09 | Two external cloud integrations: one outbound action and one inbound data retrieval. | Planned |
| F10 | Responsive mobile-friendly layouts. | Partial — landing |
| F11 | A dashboard based on application data. | Planned |
| F12 | Client-side and server-side input validation with useful feedback. | Planned |
| F13 | A user profile and at least three functional user-level customizations. | Preference schema only. UI and API pending |

## Framework requirements

| ID | Requirement | TASK-002 status |
|---|---|---|
| W01 | Recommended framework project structure. | Implemented — Angular and Nest modules |
| W02 | Separation of presentation, business logic, data access, and configuration. | Partial — config, persistence and presentation |
| W03 | Routing and parameterized routes. | Partial — root route |
| W04 | Request lifecycle demonstration. | Implemented — health flow |
| W05 | Reusable UI components and layouts. | Partial — shell |
| W06 | Local and shared state management. | Partial — signal and injectable client |
| W07 | Form handling and validation. | Planned |
| W08 | Structured data-access abstractions. | Partial — TypeORM repositories and Mongoose models registered |
| W09 | At least two implemented and consumed API endpoints. | Partial — one endpoint |
| W10 | At least one middleware component. | Implemented — request logger |
| W11 | Dependency manifests and committed lockfiles. | Implemented — npm manifests and locks |
| W12 | Environment-based configuration. | Implemented — server and Angular environments |
| W13 | Inversion of Control. | Implemented — providers |
| W14 | Constructor Dependency Injection. | Implemented — HealthService and HttpClient |
| W15 | Dependency Inversion through interfaces. | Planned |
| W16 | Consistent error handling and logging. | Partial — Nest errors and logging |
| W17 | Automated business logic and API/data tests. | Partial — config, health, database and concurrency tests. Business logic pending |
| W18 | Manual end-to-end workflow testing. | Planned |
| W19 | At least three meaningful framework customizations using supported extension points without modifying framework core. | Partial — middleware, validation and CORS configured |

## Final deliverables

| ID | Requirement | TASK-002 status |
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
