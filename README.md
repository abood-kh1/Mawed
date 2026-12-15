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

In one terminal from the root run the backend.

```sh
cd backend
npm run build
npm start
```

Use `npm run start:dev` instead for watch mode. PORT defaults to 3000. CORS_ORIGINS must list exact comma-separated browser origins without trailing slashes. Invalid settings or failed connections after retries prevent startup. Both databases are required. No business schema is created.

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

Build output goes to `frontend/dist/frontend/browser` and `backend/dist`. No lint target is configured. TypeORM CLI configuration is in `backend/src/database/data-source.ts`. Migrations and schemas belong to TASK-002.
