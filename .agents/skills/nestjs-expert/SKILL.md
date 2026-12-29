---
name: nestjs-expert
description: Implement, debug, or review Lineate's NestJS backend in apps/backend. Use for feature modules, dependency injection, controllers, request validation, provider tests, HTTP integration, and NestJS services that manage catalog inventory or checkout transactions. Skip frontend-only work.
---

# Lineate NestJS expert

## Before changing code

1. Read the [repository instructions](../../../AGENTS.md), [current architecture](../../../ARCHITECTURE.md), and relevant [implementation milestone](../../../IMPLEMENTATION_PLAN.md). Check the requested scope against the code. The plan describes future work.
2. Read the [detailed NestJS guide](https://github.com/sickn33/agentic-awesome-skills/blob/main/skills/nestjs-expert/references/detailed-guide.md) before implementation. For focused tasks, read the relevant sections plus prerequisites, safety, and validation. For end-to-end work, read the full guide. The [raw Markdown](https://raw.githubusercontent.com/sickn33/agentic-awesome-skills/main/skills/nestjs-expert/references/detailed-guide.md) is an alternative view. Apply the guide's safety, prerequisite, and validation requirements. Verify examples against the local adapter and versions. Treat historical issue counts and success claims as unverified.
3. From the repository root, inspect `package.json`, `package-lock.json`, backend TypeScript and Jest configuration, and the affected modules and tests. Use `rg --files apps/backend` and `npm ls @nestjs/common @nestjs/core @nestjs/platform-express @nestjs/testing prisma @prisma/client --depth=0`. Distinguish declared, locked, and installed versions. Check which libraries are present before using them.
4. Use available TypeScript, PostgreSQL, Prisma, Node.js, or Angular guidance when it fits the specific problem. Specialist names confer no delegation authority. Ask only when missing information, authorization, safety boundaries, or acceptance criteria block the work. Continue independent tasks.

## Trace the request and dependencies

- Start at `apps/backend/src/create-app.ts`. Keep global HTTP configuration shared by the running server and Supertest. Nest applies the `api` prefix once. Check both Angular's development proxy and Nginx if direct requests succeed but frontend requests fail.
- Follow `AppModule` into the owning feature module. For a resolution error, map the constructor index to the runtime token. Check provider registration, exports, importing modules, scope, and circular imports. Use a concrete injectable class or explicit token. Type-only interfaces disappear at runtime. Fix ownership before considering `forwardRef`.
- Keep controllers focused on HTTP and services focused on business rules. Use feature modules and the existing npm scripts. Share wire types via `@lineate/contracts`. Validate untrusted fields at runtime in the backend. Preserve public response shapes and safe error messages.
- For lifecycle bugs, trace middleware, guards, inbound interceptors, pipes, the handler, then outbound interceptors and exception handling. Preserve guest checkout. On protected routes, fail closed and enforce resource ownership and applicable tenant boundaries server-side even with valid JWT claims.
- Use one-shot diagnostics. Keep secrets, inspector ports, and heap dumps private. Verify dependency wiring by initializing the affected module or application.

## Persistence and checkout tasks

Use the [checkout design](../../../IMPLEMENTATION_PLAN.md#checkout-correctness) when working on orders. Check installed Prisma tooling and migrations first. The target database is PostgreSQL. Keep persistence behind backend services.

- Use integer cents and database prices. Treat a submitted price as a stale-price check. Validate quantities, duplicate lines, product availability, and stock before committing.
- Use a single transaction client for row locks, reads, order and item snapshots, and stock deductions. Lock product IDs in a consistent order with parameterized SQL. Recheck the checkout key after waiting. Identical retries must return the saved receipt, and conflicting payloads must fail without deducting stock twice.
- Confirm the target database and review the data impact and rollback or recovery plan before applying migrations, schema synchronization, downgrades, or production restarts. Keep seed runs repeatable and preserve orders and stock. Restrict fixture resets to a verified, isolated test database.

## Verify and report

Use the current scripts and run applicable stages in order. On Windows PowerShell, use `npm.cmd` if needed.

1. **Typecheck** — Run `npm exec --offline -- tsc -p apps/backend/tsconfig.json --noEmit` and repeat with `apps/backend/tsconfig.spec.json`.
2. **Unit tests** — Run the affected Jest provider or controller specs with `npm test -- --selectProjects backend --runTestsByPath <spec-path>`. Mock collaborators at their injection tokens. Keep unit tests independent of a live database.
3. **Integration tests** — Use Supertest with `createApp()`, await initialization, and close the app in cleanup. The baseline check is `npm test -- --selectProjects backend --runTestsByPath apps/backend/test/health.spec.ts`. For persistence changes, use real migrations and isolated PostgreSQL fixtures. For checkout, verify rollback after a write, competing orders for the last unit on separate connections, and simultaneous same-key retries.
4. **End-to-end checks** — Run existing relevant end-to-end suites when available. Follow the documented manual walkthrough for affected browser flows. A health check alone covers connectivity. Keep its result distinct from checkout coverage.

Run `npm run lint` and the affected builds when appropriate. Check the Angular consumer when contracts change. Update architecture and related documentation with the change. Report the commands run, results, skipped stages, and remaining uncertainties.
