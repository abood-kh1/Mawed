# Approved architecture

One Git repository contains two independent npm projects. The server is a layered modular monolith.

- Frontend: Angular with Standalone Components.
- Backend: NestJS.
- Runtime: Node.js.
- Programming language: TypeScript.
- Relational database: PostgreSQL.
- Document database: MongoDB.
- SQL ORM: TypeORM.
- NoSQL ODM: Mongoose.
- Styling: plain CSS.
- Communication: REST API with JSON.
- Package manager: npm.
- Version control: Git and GitHub.
- Backend testing: Jest and Supertest.
- Frontend testing: Angular-supported testing utilities.
- API documentation: Swagger/OpenAPI.
- Configuration: environment variables.
- Architecture: Modular Monolith with Layered Architecture.

## Current request lifecycle

Angular Router mounts Landing. Its signal reflects the result of HealthService using injected HttpClient. Nest applies the API prefix, CORS, request logging and global ValidationPipe. HealthController returns a constant JSON payload. The middleware logs method, path without query, status and elapsed time on finish. Nest's built-in exception layer handles HTTP errors and masks unexpected exceptions.

ConfigModule validates both connection URLs, the port and permitted origins. Both connections must succeed before listening. TypeORM shares PostgreSQL options with the migration CLI. Synchronization and migration execution at startup are disabled.

## Incremental organization

Grow Angular core (guards, interceptors, services), shared (components, directives, pipes), layouts and features as needed. Use standalone components, signals, shared services, Reactive Forms, HttpClient and responsive CSS variables. Avoid NgRx. Features follow the [scope](PROJECT_SCOPE.md).

Grow Nest common (guards, middleware, filters, pipes, decorators), config, database, integrations and feature modules as needed. Controllers own HTTP concerns. Application services own transport-independent rules and receive repository interfaces via constructor injection and runtime tokens. Repositories own persistence. Avoid circular dependencies and generic repository frameworks. Enforce authorization on the server.
