# Lineate Checkout architecture

Lineate runs an Angular frontend and a NestJS backend from one TypeScript repository. The current application checks backend connectivity. PostgreSQL runs in Docker Compose, and the health check works independently of it.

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
    db["db · PostgreSQL 17"] -->|"pg_isready succeeds"| backend["backend · Node.js 22"]
    backend -->|"GET /api/health succeeds"| frontend["frontend · Nginx"]
```

The [Dockerfile](Dockerfile) builds the backend with TypeScript and the frontend with Angular CLI. Nginx serves the compiled frontend and falls back to `index.html` for client routes. Compose publishes only the frontend on port 4200.

PostgreSQL stores its data in the `postgres-data` volume. The backend currently makes no database queries. A successful health response confirms HTTP connectivity. Compose checks PostgreSQL readiness separately.

## Verification

Jest runs both applications' suites. The [frontend tests](apps/frontend/src/app/app.component.spec.ts) use Angular TestBed and a simulated HTTP backend to check success and failure states. The [backend test](apps/backend/test/health.spec.ts) uses Supertest with the same application factory as the running server to check the route, status, and response.

To check the proxy as well, start the app using either method in the [README](README.md). Open [the health endpoint](http://localhost:4200/api/health) through port 4200 and confirm the page at [the frontend root](http://localhost:4200) shows **Backend connected**.

## Keeping this document current

Review this file with every change. Update affected sections and diagrams in the same change as the code. Describe the behavior a fresh checkout provides, and keep future milestones in the [implementation plan](IMPLEMENTATION_PLAN.md).
