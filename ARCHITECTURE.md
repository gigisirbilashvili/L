# Lineate Checkout architecture

Lineate runs an Angular frontend and a NestJS backend from one TypeScript repository. Angular displays the catalog from PostgreSQL through NestJS and Prisma. Shoppers can filter by availability, edit a persistent guest cart and review the order.

See the [README](README.md) for setup and the [implementation plan](IMPLEMENTATION_PLAN.md) for upcoming features.

## How a request travels through the application

The browser loads Angular from port 4200 and sends requests to relative `/api` URLs. The proxy changes with the environment, so Angular uses the same URL in both.

```mermaid
flowchart LR
    browser["CatalogPageComponent"] --> client["CatalogApiService"]
    client -->|"GET /api/products"| proxy{"Port 4200"}
    browser -->|Add| cart["CartStore"]
    cart <-->|Saved selections| storage["localStorage"]
    cart --> page["CartPageComponent · cart and checkout"]
    page -->|Refresh| client
    proxy -->|"npm start"| cli["Angular CLI dev server"]
    proxy -->|"Docker Compose"| nginx["Nginx in frontend"]
    cli -->|"127.0.0.1:3000"| backend["NestJS backend"]
    nginx -->|"backend:3000"| backend
    backend -->|"GET /api/products"| products["ProductsController"]
    products --> service["ProductsService"]
    service --> prisma["PrismaService"]
    prisma --> db[("PostgreSQL")]
```

### Angular catalog and cart

[AppComponent](apps/frontend/src/app/app.component.ts) hosts the header and [catalog page](apps/frontend/src/app/catalog/catalog-page/catalog-page.component.ts). The page requests products through [CatalogApiService](apps/frontend/src/app/catalog/catalog-api.service.ts). The [development proxy](apps/frontend/proxy.conf.json) or [Nginx](apps/frontend/nginx.conf) forwards the full path to NestJS. [createApp](apps/backend/src/create-app.ts) sets the global `api` prefix.

The page owns loading, retry, and empty states. A computed signal filters the loaded list by stock. Each [product card](apps/frontend/src/app/catalog/product-card/product-card.component.ts) receives a product and its cart quantity, formats cents as USD, and emits Add. Angular copies [the local images](apps/frontend/public/images/products) to the paths used by the seed.

The [routes](apps/frontend/src/app/app.routes.ts) map `/` to the catalog, `/cart` to the editable [cart page](apps/frontend/src/app/cart/cart-page/cart-page.component.ts) and `/checkout` to its read-only review mode. Both cart views reload products on entry when the cart has items. A failed request offers a retry while retaining the selection.

[CartStore](apps/frontend/src/app/cart/cart.store.ts) persists product IDs, quantities and reviewed unit prices in `lineate.cart.v1` in local storage. It validates restored lines, merges additions by UUID and limits edits to available stock. If saving fails, the header warns the shopper and edits continue in memory. Inventory stays available until purchase.

The [cart item](apps/frontend/src/app/cart/cart-item/cart-item.component.ts) emits quantity, removal and price acceptance events. Missing or sold-out items require removal. A shortage requires reducing the quantity or removing the item. The [summary](apps/frontend/src/app/cart/cart-summary/cart-summary.component.ts) displays USD amounts computed in cents once all conflicts are resolved. The total equals the subtotal. The review screen links back to the cart for edits.

### Product catalog

[ProductsModule](apps/backend/src/products/products.module.ts) imports `PrismaModule` and registers the [controller](apps/backend/src/products/products.controller.ts) and [service](apps/backend/src/products/products.service.ts). Each `GET /api/products` request reads the current catalog in one query. PostgreSQL orders rows by name and then UUID. Sold-out products remain visible with `stock: 0`.

The endpoint returns HTTP 200 with a JSON array of `CatalogProduct` objects. Prisma selects only `id`, `name`, `imageUrl`, `unitPriceCents`, and `stock`. An empty catalog returns `[]`. A failed query reaches Nest's error handler.

## Code ownership

| Location | Responsibility |
| --- | --- |
| [apps/frontend](apps/frontend) | Angular 21 standalone components, browser state, and HTTP requests. [main.ts](apps/frontend/src/main.ts) bootstraps the root component and provides the HTTP client. |
| [apps/backend](apps/backend) | NestJS 11 application and HTTP endpoints. [AppModule](apps/backend/src/app.module.ts) registers the health controller and imports the products module. [main.ts](apps/backend/src/main.ts) starts the server on `PORT`, defaulting to 3000. |
| [libs/contracts](libs/contracts/src/index.d.ts) | Shared `HealthResponse` and `CatalogProduct` TypeScript declarations imported through `@lineate/contracts`. Runtime validation belongs at the backend boundary. |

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

The health test stubs the startup connection check. The [products service tests](apps/backend/src/products/products.service.spec.ts) mock Prisma to exercise an empty catalog and a failed query. The Compose `test` service runs migrations and seeding against `test-db` before Jest. The [product database tests](apps/backend/test/product-database.spec.ts) compare the full HTTP response to the stored catalog and exercise inventory states, repeat seeding, and database constraints. They run only against `test-db/lineate_test`, which uses a separate temporary filesystem.

The [card tests](apps/frontend/src/app/catalog/product-card/product-card.component.spec.ts) cover pricing, stock, and Add events. Follow the [README walkthrough](README.md) to check the catalog through the proxy. The [health endpoint](http://localhost:4200/api/health) remains available for connectivity checks.

## Keeping this document current

Review this file with every change. Update affected sections and diagrams in the same change as the code. Describe the behavior a fresh checkout provides, and keep future milestones in the [implementation plan](IMPLEMENTATION_PLAN.md).

## Guest purchase

```mermaid
flowchart LR
  Review --> CheckoutComponent --> OrdersApiService -->|POST /api/orders| OrdersController
  OrdersController --> OrdersService --> PostgreSQL
  OrdersService -->|Receipt| OrderConfirmationComponent
```

The [checkout](apps/frontend/src/app/checkout/checkout.component.ts) saves the exact request and UUID in the cart storage slot before sending. Pending requests lock edits and can be retried after reload. Confirmed conflicts retain lines and refresh the catalog. Success clears selections and displays the saved receipt on the review page.

The [order service](apps/backend/src/orders/orders.service.ts) locks products in UUID order, checks current price and stock, calculates cents and commits order snapshots and stock deductions together. A unique checkout key supports identical retries (200), creation (201) and conflicting payloads (409). Invalid requests return 400. [Database tests](apps/backend/test/orders.spec.ts) exercise competing purchases, rollback and retries.
