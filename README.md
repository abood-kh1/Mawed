# Mawed · موعد

Wedding hall booking course project, SDEV 3308 / MOBC 4314. TASK-001 provides a standalone Angular landing page and a NestJS health API. See [scope](docs/PROJECT_SCOPE.md), [architecture](docs/ARCHITECTURE.md), [requirements](docs/COURSE_REQUIREMENTS.md) and [verification](docs/tasks/TASK-001.md).

## Prerequisites

Use Node 24.x (tested with 24.14.1), npm 11 and Git. Use Docker Desktop with Linux containers and Compose or supply two reachable development databases. The Compose setup uses PostgreSQL 17 and MongoDB 8.0.

## First run

From the repository root, install the locked dependencies separately.

```sh
npm ci --prefix backend
npm ci --prefix frontend
```

Copy `backend/.env.example` to `backend/.env` only if missing. In PowerShell use `Copy-Item backend/.env.example backend/.env` on a fresh clone. Replace both occurrences of each password placeholder with the same value, using different values for the two databases. Generate each locally with `node -p "crypto.randomBytes(24).toString('hex')"`. Keep this file private.

From the root start the development services.

```sh
docker compose --env-file backend/.env up -d
docker compose --env-file backend/.env ps
```

Wait for both databases to accept connections. Only loopback ports 5433 and 27018 are published. Compose uses development admin accounts and persistent volumes. Passwords initialize on first use and editing the file does not rotate existing credentials. Stop with `docker compose --env-file backend/.env down` to retain the volumes. For existing development servers skip Compose and set POSTGRES_URL and MONGO_URL with database names and appropriate credentials.

From the backend directory initialize storage once the containers are ready.

```sh
cd backend
npm run migration:show
npm run migration:run
npm run mongo:indexes
cd ..
```

TypeORM uses POSTGRES_URL. Review pending migrations before applying them. From backend, use `npm run typeorm -- migration:generate src/database/migrations/ChangeName` against an isolated database and review both directions. `npm run migration:revert` undoes the last migration and can destroy its data. Use it only on disposable databases for rehearsal. Never revert the initial migration on populated development storage. Mongo index creation uses MONGO_URL and verifies declared keys and uniqueness without dropping other indexes. Neither operation runs automatically.

## Optional development data

In a fresh PowerShell session from backend, set NODE_ENV and provide a password explicitly. This example prompts without echoing it.

```powershell
$env:NODE_ENV = 'development'
$env:SEED_PASSWORD = Read-Host 'Development fixture password' -MaskInput
try { npm run seed } finally { Remove-Item Env:SEED_PASSWORD }
```

The seed accepts the example Compose URLs on 127.0.0.1 only. It creates five fictional accounts (demo0 through demo4 at example.test), three halls and sample records. SQL uses a single transaction, separate scrypt salts and dates relative to Asia/Gaza. Stable IDs prevent duplicates. Reruns skip the existing SQL fixture group, preserve passwords and dates, and insert missing auxiliary documents. They do not repair edited SQL data. Inspect conflicts manually. Keep the seed password out of version control.

## Start the applications

In one terminal from the root run the backend.

```sh
cd backend
npm run build
npm start
```

Use `npm run start:dev` instead for watch mode. PORT defaults to 3000. CORS_ORIGINS must list exact comma-separated browser origins without trailing slashes. Invalid settings or failed connections after retries prevent startup. Both databases are required. Schema changes require explicit migrations.

In a second terminal from the root run Angular.

```sh
cd frontend
npm start
```

Open [Mawed](http://localhost:4200) and look for **Backend connected**. The [health endpoint](http://localhost:3000/api/health) should return `{"status":"ok","service":"mawed-backend"}`. Inspect [Swagger](http://localhost:3000/api/docs) or [OpenAPI JSON](http://localhost:3000/api/docs-json). If unavailable, check the backend logs, ports and exact browser origin, then select **Try again**.

Angular development uses `frontend/src/environments/environment.development.ts`. Update its API URL if PORT changes. Production builds use `environment.ts` and expect same-origin routing for `/api`. Never put secrets in browser configuration.

## Tests and production builds

Run from the repository root. Tests use Angular HTTP testing utilities and an isolated Nest health module, so no live databases are needed. Use the browser procedure above to verify real communication.

```sh
npm test --prefix frontend -- --watch=false
npm run build --prefix frontend
npm test --prefix backend
npm run test:e2e --prefix backend
npm run build --prefix backend
```

Build output goes to `frontend/dist/frontend/browser` and `backend/dist`. No lint target is configured. TypeORM CLI configuration is in `backend/src/database/data-source.ts`. Run `npm run test:db --prefix backend` with both Compose services running for the additional database tests. These use POSTGRES_PASSWORD and MONGO_PASSWORD from backend/.env, fixed loopback endpoints and random mawed_test_ database names. They create and remove only their own test databases. See [TASK-002](docs/tasks/TASK-002.md) and [database design](docs/DATABASE_DESIGN.md).
