# Lineate Checkout architecture

Lineate runs an Angular frontend and a NestJS backend from one TypeScript repository. NestJS connects to PostgreSQL through Prisma. Angular currently displays the result of the backend health check.

See the [README](README.md) for setup and the [implementation plan](IMPLEMENTATION_PLAN.md) for upcoming features.

## How a request travels through the application

The browser loads Angular from port 4200 and sends requests to relative `/api` URLs. The proxy changes with the environment, so Angular uses the same URL in both.

```mermaid
flowchart LR
    browser["Angular in the browser"] -->|"GET /api/health"| proxy{"Port 4200"}
    proxy -->|"npm start"| cli["Angular CLI dev server"]
    proxy -->|"Docker Compose"| nginx["Nginx in frontend"]
    cli -->|"127.0.0.1:3000"| backend["NestJS backend"]
    nginx -->|"backend:3000"| backend
    backend --> controller["HealthController"]
```

1. [AppComponent](apps/frontend/src/app/app.component.ts) uses Angular's `HttpClient` to request `GET /api/health` when the component starts.
2. The [development proxy](apps/frontend/proxy.conf.json) or [Nginx](apps/frontend/nginx.conf) forwards the request with the full path.
3. [createApp](apps/backend/src/create-app.ts) sets the global `api` prefix. [HealthController](apps/backend/src/health.controller.ts) handles `GET /health` under that prefix and returns HTTP 200 with `{"status":"ok"}`.
4. Angular converts the response into a signal. The page displays a connecting message, then reports whether the backend is reachable.

## Code ownership

| Location | Responsibility |
| --- | --- |
| [apps/frontend](apps/frontend) | Angular 21 standalone components, browser state, and HTTP requests. [main.ts](apps/frontend/src/main.ts) bootstraps the root component and provides the HTTP client. |
| [apps/backend](apps/backend) | NestJS 11 application and HTTP endpoints. [AppModule](apps/backend/src/app.module.ts) registers the health controller. [main.ts](apps/backend/src/main.ts) starts the server on `PORT`, defaulting to 3000. |
| [libs/contracts](libs/contracts/src/index.d.ts) | TypeScript declarations shared through `@lineate/contracts`. Both apps import `HealthResponse` as a type. Runtime validation belongs at the backend boundary. |

Both apps use [strict TypeScript settings](tsconfig.base.json), one npm lockfile, and [root npm scripts](package.json). Each app can build and start independently. The apps communicate over HTTP and share types through the contracts library.

### Conventions for new features

- **Frontend** — Group pages, components, services, and their tests by feature. Smart pages coordinate data and actions. Presentational components receive inputs and emit events. Put feature HTTP calls in services.
- **Backend** — Group controllers and services in NestJS feature modules. Controllers handle HTTP input and responses. Services own business rules and database operations.
- **Contracts** — Share request, response, and error shapes. Keep framework classes, persistence models, and implementation details inside the app that owns them.

## Runtime and storage

[Docker Compose](compose.yaml) starts the services in dependency order. The arrows below represent startup checks.

```mermaid
flowchart LR
    db["db · PostgreSQL 17"] -->|"pg_isready succeeds"| init["init · migrate and seed"]
    init -->|"exits successfully"| backend["backend · Node.js 22"]
    backend -->|"GET /api/health succeeds"| frontend["frontend · Nginx"]
```

The [Dockerfile](Dockerfile) builds the backend with TypeScript and the frontend with Angular CLI. Nginx serves the compiled frontend on port 4200 and falls back to `index.html` for client routes. Compose exposes PostgreSQL to local development tools at `127.0.0.1:5433`.

### Product persistence

The [Prisma configuration](prisma.config.ts) points to the [product schema](apps/backend/prisma/schema.prisma), versioned migrations, and seed entry point. Installation generates the CommonJS-compatible client under `apps/backend/src/generated/prisma`. The CLI and backend share [database URL resolution](apps/backend/src/prisma/database-url.ts). Compose uses `db:5432` internally.

[PrismaModule](apps/backend/src/prisma/prisma.module.ts) exports a single [PrismaService](apps/backend/src/prisma/prisma.service.ts) for feature modules to inject. It uses the PostgreSQL adapter, checks connectivity before Nest accepts requests, and disconnects on shutdown. The health route itself reports HTTP availability.

PostgreSQL stores product UUIDs, names, descriptions, image paths, integer prices in cents, stock, and timestamps in the `postgres-data` volume. Database checks reject negative stock and prices. The [seed](apps/backend/prisma/products.ts) inserts six samples using fixed UUIDs and skips conflicts so restarts preserve edits.

## Verification

Jest runs both applications' suites. The [frontend tests](apps/frontend/src/app/app.component.spec.ts) use Angular TestBed and a simulated HTTP backend to check success and failure states. The [backend test](apps/backend/test/health.spec.ts) uses Supertest with the same application factory as the running server to check the route, status, and response.

The health test stubs the startup connection check. The Compose `test` service runs migrations and seeding against `test-db` before Jest. The [product database tests](apps/backend/test/product-database.spec.ts) run only against `test-db/lineate_test` and exercise inventory states, repeat seeding, and database constraints. This database uses a separate temporary filesystem.

To check the proxy as well, start the app using either method in the [README](README.md). Open [the health endpoint](http://localhost:4200/api/health) through port 4200 and confirm the page at [the frontend root](http://localhost:4200) shows **Backend connected**.

## Keeping this document current

Review this file with every change. Update affected sections and diagrams in the same change as the code. Describe the behavior a fresh checkout provides, and keep future milestones in the [implementation plan](IMPLEMENTATION_PLAN.md).
