# Mini e-commerce checkout

**Phases 4–6 · Guest purchases, reliability and submission**

The first release lets a guest browse products, manage a cart, place an order, and see a receipt. A reviewer can start the app and run the tests with Docker Compose. The release includes all mandatory requirements and five bonuses.

| Bonus | Acceptance check |
| --- | --- |
| Inventory availability | The catalog shows stock. Sold-out products remain visible with purchasing disabled. |
| Purchase limits | The UI limits quantities and the API independently rejects requests above available stock. |
| Server-side pricing | The API uses database prices. A price change requires another review before purchase. |
| Transactions | A failed purchase leaves no partial order, order items, or stock deductions. |
| Concurrent purchases | Two different shoppers competing for the last unit produce exactly one order. |

Order statuses are the final stretch goal. The first release is ready to submit when milestones 1–6 pass.

## Product decisions

- Use guest checkout. Placing an order records a purchase. Accounts, payment processing, shipping details, taxes, and discounts are outside the assignment scope.
- Use USD and integer cents. Line total = unit price × quantity. Subtotal = sum of line totals. Total = subtotal. Format money for display in Angular.
- Keep one cart per browser in local storage. Adding a product again increases its quantity. Quantities start at one. Use an explicit Remove action.
- Adding to the cart does not reserve stock. Refresh availability when opening the cart and checkout. Resolve stock or price changes before submitting again.
- Show the order ID, purchased items, prices, quantities, and totals on success. The receipt comes from the saved order. Provide a way back to the catalog.

## Workspace and ownership

Use one repository with npm scripts, TypeScript, Angular standalone components, the Angular CLI esbuild-based builder, NestJS, PostgreSQL, and Prisma. Use one package lockfile. Keep the two applications independently runnable.

```text
apps/
  frontend/src/app/
    catalog/       catalog-page, product-card, catalog-api.service
    cart/          cart-page, cart-item, cart-summary, cart.store
    checkout/      checkout-page, order-confirmation, orders-api.service
    app.component
    app.routes
  backend/
    src/
      products/    module, controller, service
      orders/      module, controller, request DTOs, checkout service
      prisma/      database client and lifecycle
    prisma/        schema, migrations, seed
    test/          HTTP integration tests and database fixtures
libs/
  contracts/       shared request, response, and error types
compose.yaml
README.md
```

### Angular

Organize code by feature and place unit tests beside the code they cover. A page owns orchestration. A presentational component renders inputs and emits user actions.

| Route | Smart component | Presentational components and actions |
| --- | --- | --- |
| `/` | `CatalogPage` loads products and adds items to the cart | `ProductCard` displays image, name, price, and stock, then emits Add |
| `/cart` | `CartPage` refreshes products and coordinates edits | `CartItem` emits quantity changes and removal. `CartSummary` displays totals |
| `/checkout` | `CheckoutPage` reviews items, submits, handles conflicts, and displays the result | Reuse `CartSummary`. `OrderConfirmation` renders the receipt |

- Use a root-provided `CartStore` with signals for cart lines and computed values for item count, line totals, subtotal, and total. The header reads the count from the same store.
- Persist product IDs, quantities, and last reviewed prices. Validate restored data and recover from malformed storage. Treat every restored value as untrusted.
- Keep HTTP calls in feature services. Pass data into presentational components through inputs. Handle their outputs in the page. Keep shared API types independent of Angular, NestJS, and Prisma.
- Handle loading, empty, failed, and retry states. An empty cart cannot submit an order. Keep the cart editable after a confirmed rejection. Show which items need attention.
- Use labeled controls, visible keyboard focus, readable errors, and a layout that works on mobile and desktop.

### NestJS and PostgreSQL

Controllers validate requests and translate outcomes into HTTP responses. The checkout service owns pricing, inventory, and the transaction. Use Prisma directly in the services. Keep the locking query in one place.

| Table | Stored fields | Integrity rules |
| --- | --- | --- |
| Product | UUID, name, description, image URL, unit price in cents, stock, creation and update times | Nonnegative price and stock |
| Order | ID, checkout key, created time, currency, subtotal and total in cents | Unique checkout key and nonnegative amounts |
| OrderItem | Order ID, product ID, product name and unit price at purchase, quantity | Foreign keys, unique product per order, positive quantity, nonnegative price |

Use stable product IDs in the seed. Include available, low-stock, and sold-out examples with local images. Insert missing products on startup so restarting preserves purchases and stock. Add database checks in versioned migrations. Preserve historical order lines when the catalog changes.

## HTTP contract

Use relative `/api` URLs from Angular. Route them to NestJS through the web server in Compose and a proxy during local development.

| Request | Result |
| --- | --- |
| `GET /api/products` | `200` with a `CatalogProduct[]` sorted by name, then UUID. Each has `id`, `name`, `imageUrl`, `unitPriceCents`, and `stock`. |
| `POST /api/orders` | `201` with the committed receipt. An identical retry with the same checkout key returns `200` and the original receipt. |

Example order request

```json
{
  "checkoutKey": "8bb9253d-4027-4a46-91d3-9afd3ab2cfd4",
  "items": [
    { "productId": "5e492212-9969-46e6-8bb0-dc233df4c5df", "quantity": 2, "expectedUnitPriceCents": 1250 }
  ]
}
```

The receipt includes `orderId`, `createdAt`, `currency`, `items`, `subtotalCents`, and `totalCents`. Each line includes the product ID, saved name, quantity, unit price, and line total. The example above totals 2,500 cents if the database price is still 1,250 cents.

| Outcome | API behavior | Shopper experience |
| --- | --- | --- |
| Invalid input | `400` for an empty cart, duplicate IDs, malformed fields, unexpected fields, or invalid quantities | Preserve the cart and show what needs correction |
| Product unavailable, stock shortfall, or price change | `409` with item-level codes, IDs, and current values where available | Refresh affected lines, show changes, and require explicit resubmission |
| Same key with different items, quantities, or expected prices | `409 CHECKOUT_KEY_REUSED` | Show a conflict and prevent automatic resubmission |
| Lost response or unexpected failure | Return a generic `500` when possible and log the underlying error on the server | Offer Retry for the same pending purchase |

## Checkout correctness

1. Angular creates one random UUID per checkout attempt and saves the pending request before sending it. Disable repeat submission while the request is in flight. Preserve the pending request across reloads so a lost response can be retried before refreshing prices or changing the cart.
2. NestJS validates the key and item list. Require positive integer quantities and nonnegative integer expected prices within supported numeric ranges. Reject client-supplied totals. Sort lines by product ID for comparison.
3. Look up the checkout key. For a completed purchase, compare the submitted lines with the saved order items and replay the receipt or return a key conflict. This works even if the purchase exhausted stock.
4. In one Prisma transaction, lock all requested product rows in stable ID order using a parameterized PostgreSQL `SELECT ... ORDER BY id FOR UPDATE`. Recheck the checkout key after waiting for locks so simultaneous retries see the completed order.
5. Check every product exists, has sufficient stock, and matches the reviewed price. Compute all amounts from locked database rows and check numeric bounds. A failed check aborts the transaction.
6. Save the order and its item snapshots, deduct quantities, and commit. The unique checkout key protects against concurrent insertion. On a checkout-key uniqueness conflict, roll back and compare with the winning order outside the failed transaction.
7. Return the saved receipt after commit. Clear the purchased cart and pending request on success. Release the pending request on a confirmed validation or inventory rejection. A corrected purchase gets a fresh key.

## Implementation milestones

| Step | Work | Exit check |
| --- | --- | --- |
| 1. Runnable workspace | Set up both apps and shared contracts. Configure npm scripts, Jest, linting, builds, Compose, and API routing. | Angular reaches NestJS through `/api`. Both apps build and their test runners start. |
| 2.1 Database | Add the product migration, seed, and NestJS database provider. | A fresh database contains the sample products. Restarting preserves manually changed stock. |
| 2.2 Products API | Expose the catalog through the products module. | The HTTP response matches the shared contract and current database values. |
| 2.3 Catalog UI | Add the catalog page, local images for the seeded paths, and stock states. | The catalog displays products and disables purchasing sold-out items. |
| 3. Cart | Persist cart lines, edit quantities, calculate totals and navigate to checkout review. | Add the same product twice, edit, remove, reload, and verify totals and stock limits. |
| 4. Order creation | Add order migrations, request validation, transaction, server pricing, receipt, and checkout UI. | A multi-item purchase creates one order and the correct lines, deducts stock, and clears the cart after confirmation. |
| 5. Failure and concurrency checks | Exercise conflicting orders, duplicate submissions, lost responses, and rollback. Complete recovery UI. | The database and shopper-facing behavior pass the cases below. |
| 6. Submission | Run the full suite, production builds, lint, clean setup, and manual walkthrough. Finish the README. | A reviewer can clone, run, test, and verify the app using the documented commands. |
| 7. Optional order statuses | Revisit after the first release passes. Decide which transitions and actions the assignment warrants. | If cancellation is added, test valid transitions and exactly-once stock restoration on repeated requests. |

## Test plan

Add tests with each milestone. Use Jest throughout, Angular TestBed for components, and Supertest against a NestJS app configured with the same validation as production. Run database tests against an isolated PostgreSQL instance with real migrations and resettable fixtures.

| Coverage | Cases |
| --- | --- |
| Cart store and components | Add, merge, edit, remove, empty cart, cents arithmetic, restore after reload, malformed storage, stock limits, and the correct row responding to each action |
| Checkout UI | Disable during submission, show item conflicts, retain the cart on failure, reuse the key after a lost response, and render the saved receipt on success |
| API and persistence | Validate input, reject tampered prices, verify saved line snapshots and totals, and confirm later catalog changes leave the receipt intact |
| Atomicity | Reject a mixed cart with one unavailable item. Separately force a failure after a write inside the transaction and verify all three tables return to their initial state |
| Concurrency | Use separate database connections and overlapping requests for one remaining unit. Expect one success, one stock conflict, one order, and zero remaining stock |
| Retry safety | Send the same key sequentially and concurrently. Expect one order ID and one stock deduction. Change the payload with the same key and expect a conflict |

Run database test cases serially for fixture isolation while allowing parallel requests inside a concurrency test. Use a held database lock to make both competing requests overlap reliably.

## Docker and handoff

Planned reviewer commands

```sh
docker compose up --build
docker compose run --build --rm test
docker compose down
```

- `db` uses a named volume and a health check. A one-shot `init` service waits for it, applies migrations, and seeds missing products. Start `backend` after initialization succeeds. Serve Angular through `frontend` on `http://localhost:4200`.
- The test service starts its own `test-db` dependency, applies migrations, loads fixtures, and runs the suite. Keep test services out of normal startup. Target only the test database during fixture resets.
- Document prerequisites, configuration defaults, app URL, test commands, migration and seed behavior, architecture decisions, and troubleshooting in the README.
- Walk through a successful checkout in a browser. Then use two separate browser sessions to buy the last unit. Confirm the second shopper sees a recoverable conflict. Check keyboard use and a narrow viewport.
- Verify the tracked source, lockfile, migrations, seed assets, tests, Compose setup, and README from a clean checkout. Confirm repository visibility or reviewer access before sharing the Git link.
