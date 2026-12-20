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

## Persistence providers

AppModule registers six TypeORM repositories and three Mongoose models through forFeature. Definitions live in backend/src/database and are shared with the CLI and tests. Environment configuration supplies the connections. Nest dependency injection manages provider lifetimes.

Explicit migrations version the relational constraints. Mongoose index initialization runs separately. The [transaction protocol](DATABASE_DESIGN.md) requires a transaction-scoped EntityManager for every conflicting writer.

## Authentication

Angular loads the login and account pages on demand. Session keeps the current user in a signal and the bearer token in memory. The router redirects signed-out visitors to login.

Nest validates inputs and checks protected requests with AuthGuard. It verifies the token and loads the active user from PostgreSQL. RolesGuard checks the current role for admin operations. AuthService depends on the UserRepository abstraction, bound to PostgresUserRepository in AuthModule and replaced in isolated HTTP tests. Only the login query selects the password hash. See [API contracts](API_CONTRACTS.md).

### Following an account request

- W02, W03, W06–W09. Angular routes load AuthPage and AccountPage. Reactive Forms capture input, component signals track busy and error states, and Session shares the signed-in user. The browser checks confirmation before registration.
- W04, W10, W16, W19. authInterceptor adds the bearer only for the configured API origin and protected paths. A 401 clears the matching session. Sign-out clears browser memory. RequestLoggerMiddleware omits query strings, headers and bodies. The global ValidationPipe rejects extra properties. Nest maps HTTP exceptions to status and message.
- W12–W15. ConfigModule validates HOST, PORT, allowed origins, signing secret and database URLs. AuthModule binds the UserRepository symbol to PostgresUserRepository. Nest injects that interface into AuthService and AuthGuard. Tests substitute FixtureUsers. The repository handles SQL and the service maps safe account views.
- AuthGuard checks HS256, issuer, audience, subject, expiry and account version. RolesGuard reads current PostgreSQL permissions. The admin status update changes the flag and version together. LoginLimitGuard counts requests by peer IP in one process. Its counter resets each minute or on restart.
- W17–W18. Jest and Supertest cover guards and DTOs. Disposable databases exercise storage. Angular TestBed covers forms and sessions. See the latest task report for Chrome workflows.
