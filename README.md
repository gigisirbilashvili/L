# Lineate Checkout
I can explain every decision and even how V8 works under the hood
##
Angular displays the product catalog served by NestJS from PostgreSQL through Prisma.

## Run with Docker Desktop

Start Docker Desktop with Linux containers enabled. From the repository root, run

```sh
docker compose up --build
```

Open [localhost:4200](http://localhost:4200). Turn on **In stock only** to hide the sold-out Canvas Tote. Add the last Oak Desk Tray and check that its button reads **Limit reached**.

Add two Pocket Notebooks and open [Cart](http://localhost:4200/cart). With the seed prices, the total should be **$41.90**. Reload to check persistence, remove the tray and reduce the notebook quantity to one. Select **Continue to checkout** to review the **$8.95** total. Select **Place order**. Verify the receipt, empty cart and reduced stock after returning to the catalog. This records a guest order without charging a payment method.

Open [GET /api/products](http://localhost:4200/api/products) to see the six seeded products. The API returns prices in USD cents. Angular formats them as dollars and serves the photos from [the product images folder](apps/frontend/public/images/products).

The same commands work from Ubuntu WSL with Docker Engine and the Compose plugin. Nginx serves the Angular frontend and proxies `/api` to NestJS. Reserve port 4200 for the frontend and loopback port 5433 for local PostgreSQL access.

Compose waits for PostgreSQL, runs the `init` service to apply migrations and insert missing products, then starts the backend and frontend. An exit code of 0 for `init` means setup succeeded. Run `docker compose logs init` to inspect migration and seed results.

If an Ubuntu WSL build reports `EAI_AGAIN registry.npmjs.org` and DNS works on the WSL host, set `LINEATE_BUILD_NETWORK=host` in a local `.env` file. This setting applies only to image builds. Docker Desktop uses the default build network on a fresh clone.

Run all Jest suites, including migration and seed checks against a separate PostgreSQL database, with

```sh
docker compose run --build --rm test
```

Stop the stack and test database with `docker compose --profile test down`. The named volume retains development data. The test database uses temporary storage.

## Develop with Node.js

Use Node.js 22.12+ within the 22.x series or Node.js 24. Stop the Compose stack first to free port 4200.

```sh
npm ci
docker compose up -d --wait db
npm run db:init
npm start
```

Keep the Docker engine running during development. Angular CLI serves the client on port 4200 and proxies `/api` to NestJS on port 3000.

The host defaults to `postgresql://lineate:lineate_local@127.0.0.1:5433/lineate`. To use another local PostgreSQL instance, set `DATABASE_URL` in the root `.env` before running database commands. Check the target before applying migrations. Compose supplies its own internal database URLs.

| Command | Purpose |
| --- | --- |
| `npm run start:frontend` | Start the Angular dev server |
| `npm run start:backend` | Start NestJS in watch mode |
| `npm run db:generate` | Rebuild the Prisma client after schema changes. Installation runs this automatically. |
| `npm run db:migrate` | Apply committed migrations to the configured database |
| `npm run db:seed` | Insert missing sample products while preserving existing rows |
| `npm run db:init` | Apply migrations and seed in sequence |
| `npm test` | Run Angular TestBed and Supertest locally. Database tests require the Compose test service. |
| `npm run lint` | Check TypeScript with ESLint |
| `npm run build` | Compile both apps into `dist/apps` |

See the [architecture guide](ARCHITECTURE.md) for the project structure, request flow, and service boundaries. The [implementation plan](IMPLEMENTATION_PLAN.md) covers upcoming milestones.

## Verify order recovery

Use the same cart in a single browser tab. If confirmation is interrupted, open checkout and select **Retry order**. The browser resends the original request. The service returns the stored receipt for an already completed purchase. Browser storage must be writable to start a purchase.

The Compose test command above runs the [checkout integration tests](apps/backend/test/orders.spec.ts) on a temporary database. One test deliberately raises an inventory error to verify transaction rollback. Nest logs the forced failure even when the test passes. Check the final Jest summary.

## API example

Send a POST to `/api/orders` with Content-Type `application/json`. Use a fresh UUID for each new purchase and the current product ID and price from the catalog.

```json
{
  "checkoutKey": "8bb9253d-4027-4a46-91d3-9afd3ab2cfd4",
  "items": [
    { "productId": "5e492212-9969-46e6-8bb0-dc233df4c5df", "quantity": 1, "expectedUnitPriceCents": 1250 }
  ]
}
```

Expect HTTP 201 and a receipt. Replay the same payload for HTTP 200 and the same order ID. Changing the quantity with that key returns HTTP 409. Each new successful purchase permanently reduces inventory in the development volume.
