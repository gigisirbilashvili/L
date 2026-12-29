# Lineate Checkout

The first development milestone connects an Angular client to a NestJS health endpoint. Docker Compose also starts PostgreSQL for the upcoming catalog and checkout work.

## Run with Docker Desktop

Start Docker Desktop with Linux containers enabled. From the repository root, run

```sh
docker compose up --build
```

Open [localhost:4200](http://localhost:4200). The page should display **Backend connected**. The [health endpoint](http://localhost:4200/api/health) should return `{"status":"ok"}`.

The same commands work from Ubuntu WSL with Docker Engine and the Compose plugin. Nginx serves the Angular frontend and proxies `/api` to the NestJS backend. Only port 4200 is published.

If an Ubuntu WSL build reports `EAI_AGAIN registry.npmjs.org` and DNS works on the WSL host, set `LINEATE_BUILD_NETWORK=host` in a local `.env` file. This setting applies only to image builds. Docker Desktop uses the default build network on a fresh clone.

Run the Jest suites in a separate container with

```sh
docker compose run --build --rm test
```

Stop the stack with `docker compose down`. The named volume retains PostgreSQL data.

## Develop with Node.js

Use Node.js 22.12+ within the 22.x series or Node.js 24. Stop the Compose stack first to free port 4200.

```sh
npm ci
npm start
```

Angular CLI serves the client on port 4200 and proxies `/api` to the NestJS server on port 3000. The health endpoint runs independently of PostgreSQL.

| Command | Purpose |
| --- | --- |
| `npm run start:frontend` | Start the Angular dev server |
| `npm run start:backend` | Start NestJS in watch mode |
| `npm test` | Run Angular TestBed and Supertest suites with Jest |
| `npm run lint` | Check TypeScript with ESLint |
| `npm run build` | Compile both apps into `dist/apps` |

See the [architecture guide](ARCHITECTURE.md) for the project structure, request flow, and service boundaries. The [implementation plan](IMPLEMENTATION_PLAN.md) covers upcoming milestones.
