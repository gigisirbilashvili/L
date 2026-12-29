---
name: angular-expert
description: Build, refactor, debug, or review Angular features in Lineate's apps/frontend. Use for feature folders, smart pages and dumb components, signals, HTTP services, accessible templates, and Jest or TestBed tests. Skip backend-only tasks.
---

# Lineate Angular expert

Read the [repository instructions](../../../AGENTS.md), [current architecture](../../../ARCHITECTURE.md), and relevant [Angular plan](../../../IMPLEMENTATION_PLAN.md#angular). Inspect the affected feature, its consumers, and nearby tests before editing. Check `package.json`, `angular.json`, and the installed dependencies before using optional packages such as Angular Router. Build only the requested slice of the plan.

## Organize by feature

Keep each feature under `apps/frontend/src/app/<feature>/`. Place a component's template, styles, and Jest spec beside its TypeScript file. Follow the repository's standalone component and `*.component.ts` conventions. Keep the application shell focused on layout and navigation as features arrive.

Use the planned features as examples of ownership. Create folders as their contents become necessary.

| Feature | Smart page | Dumb components | Data owner |
| --- | --- | --- | --- |
| `catalog/` | `CatalogPage` loads products and handles Add | `ProductCard` | `CatalogApiService` reads products |
| `cart/` | `CartPage` coordinates edits | `CartItem`, `CartSummary` | `CartStore` owns lines and derived totals |
| `checkout/` | `CheckoutPage` coordinates review, submission, and recovery | `OrderConfirmation`, reused `CartSummary` | `OrdersApiService` submits orders |

Keep domain-specific components in their owning feature even when a second page uses them. Move genuinely generic UI into `shared/` once multiple features need it. Prefer a small component with a clear responsibility over extra layers for every template fragment.

## Keep data flow explicit

- **Smart pages** inject services and stores, coordinate navigation, own loading and error states, and translate outputs into actions. Keep domain rules in the store or service that owns the data.
- **Dumb components** render typed `input()` or `input.required()` values and emit typed `output()` events. Keep transient view state such as an expanded panel local. Leave HTTP, routing, storage, and store access to their owners. Treat inputs as immutable.
- **Example** — `CartItem` emits `quantityChange` with the requested number. The parent binds `(quantityChange)="cart.setQuantity(line.productId, $event)"`. The store updates the matching line, and `CartSummary` receives the recomputed totals. Track rows by product ID so removing the first row preserves the identity of the others.

## State and requests

- Use private writable signals and expose read-only values. Derive counts and totals with `computed()`. Reserve effects for external synchronization such as persistence. Restore and validate persisted state before enabling writes.
- Keep one root-provided cart store shared by the header, catalog, cart, and checkout. Use integer cents for arithmetic and format currency at the display boundary. Handle malformed or unavailable browser storage gracefully.
- Put feature requests in typed `HttpClient` services using relative `/api` paths and type imports from `@lineate/contracts`. Keep transport types independent of UI state. Use RxJS for request lifecycles and signals for rendered state. Avoid duplicate subscriptions and dispose of long-lived subscriptions with the component.
- For checkout work, follow the [retry and pricing rules](../../../IMPLEMENTATION_PLAN.md#checkout-correctness). Disable repeat submission while pending. Retain the exact request and key after an uncertain response. On a confirmed price or stock conflict, preserve the cart and require review. Clear purchased items only after confirmation and render the server receipt.

## Templates and usability

Prefer standalone components with `OnPush`, strict templates, `@if`, and `@for` with stable keys. Keep transformations out of template expressions. Scope styles to the feature and keep global styles for shared foundations.

Cover loading, empty, success, and recoverable error states where relevant. Use native controls, visible focus, contextual labels such as “Remove mug”, and accessible feedback for quantity errors or checkout results. Check keyboard operation and narrow layouts.

## Verify changes

Use the existing zoneless Jest and Angular TestBed setup. Follow the [component test example](../../../apps/frontend/src/app/app.component.spec.ts). Test observable behavior at the boundary being changed.

- Drive a presentational component through `fixture.componentRef.setInput()` and DOM interactions. Assert rendered values and emitted payloads.
- Test page wiring with more than one cart line. Verify that editing or removing a row targets the right product. Test store calculations, stock limits, and recovery from invalid persisted data separately.
- For HTTP tests, provide `provideHttpClient()` before `provideHttpClientTesting()`. Assert the method, URL, and relevant payload, flush success or failure, then verify outstanding requests with `HttpTestingController`.

Run these commands from the repository root for frontend implementation changes. Use `npm.cmd` on Windows when needed. The standalone spec typecheck uses bundler resolution for Angular package exports while Jest keeps its CommonJS runtime settings.

```sh
npm run build:frontend
npm exec --offline -- tsc -p apps/frontend/tsconfig.spec.json --noEmit --module ESNext --moduleResolution bundler
npm test -- --selectProjects frontend
npm run lint
```

For shared contract changes, check both consumers. Use the [README](../../../README.md) to run a manual browser walkthrough for changed interactions. Report which checks ran and any gaps. Update the architecture guide in the same change when feature ownership or data flow changes.
