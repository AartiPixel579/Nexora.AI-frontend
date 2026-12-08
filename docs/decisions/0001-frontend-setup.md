# 0001 - Frontend setup: two Next.js apps, Docker for development (F01)

Status: accepted
Date: 2026-12-08

## Context

The frontend has an admin dashboard for client companies and a chat widget for their
websites. It must use the backend API exactly as its OpenAPI contract describes, and
both developers must run the same tools.

## Decision

1. **One repo, npm workspaces:** `apps/dashboard` (port 3000), `apps/widget` (port 3001),
   `packages/api` (shared API client).
2. **Next.js 16 (App Router) + React 19 + TypeScript 5.9 + Tailwind CSS 4, Node.js 22.**
   ESLint 9 (the version Next.js 16's lint rules support; its React plugin does not
   support ESLint 10 yet) and Prettier. TanStack Query for loading data.
3. **API types from the contract:** `openapi-typescript` generates types from the
   backend's `docs/openapi/core.yaml`; `openapi-fetch` makes typed calls. A wrong path or
   body is a TypeScript error. The generated file is committed (builds need no network);
   `npm run api:types` refreshes it.
4. **The browser only talks to its own app:** `/api/core/...` is forwarded to core-service
   by Next.js (`rewrites`, address in `CORE_API_URL`). No CORS needed for the dashboard.
   Paths are passed on exactly, trailing slash included (`skipTrailingSlashRedirect` +
   a rule for paths ending in `/`), because the backend has both `/health/` and `/v1/users`.
   The backend sees its own address as `Host`, so in Docker its `DJANGO_ALLOWED_HOSTS`
   must include `core`.
5. **Local development in Docker** (`docker-compose.yml`): Node 22 for everyone, packages
   in a Docker volume, the apps join the backend's network (`nexora_default`) and call
   `http://core:8001`. File changes are noticed by polling (Windows folders). The ports on
   the laptop can be changed in `.env` (`DASHBOARD_PORT`, `WIDGET_PORT`).
6. **Production:** Vercel (architecture decision), Node 22; Docker is not used there.
7. **CI:** format, lint, type check and build on every PR; one required check `ci-passed`.

## Consequences

- The backend's `.env.example` should list `core` in `DJANGO_ALLOWED_HOSTS` (backend PR).
- The widget will be embedded on other websites and call the backend from there: it will
  need CORS (with the publishable key's allowed domains) in the backend - a later task.
- The login token handling (refresh token in an httpOnly cookie) comes with F02.
- Component tests (Vitest + Testing Library) start with F02's screens.
