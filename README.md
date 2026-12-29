# Nexora.AI — Frontend

Frontend for the Nexora.AI multi-tenant AI chatbot platform:

- **Dashboard** (`apps/dashboard`, port 3000): for client companies — login, onboarding, branding,
  install (API keys), knowledge sources and their settings, learned answers, analytics, team
  and query types, branding with suggested questions
- **Widget** (`apps/widget`, port 3001): the chat widget and its test page

Stack: Next.js 16 + React 19 + TypeScript + Tailwind CSS 4, Node.js 22.
Backend API: https://github.com/AartiPixel579/Nexora.AI-backend
Decisions and reasons: [`docs/decisions/`](docs/decisions/).

## Run it locally (Docker)

Everyone uses the same Node.js version (22) through Docker, whatever is installed on the
laptop. Production does not use Docker: the apps are deployed to Vercel.

1. Start the **backend** first (in its repo): `docker compose up -d`
2. The backend must accept calls from the frontend container: its `.env` needs
   `DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,core`
3. Here:

   ```powershell
   docker compose up -d
   ```

   The first start installs the packages (a few minutes).

4. Open http://localhost:3000 (dashboard) and http://localhost:3001 (widget).
   Both show **"Backend: connected"** when they can reach core-service.

   Port 3000 or 3001 already used on your laptop? Copy `.env.example` to `.env` and set
   `DASHBOARD_PORT` / `WIDGET_PORT` (example: `DASHBOARD_PORT=3002`), then `docker compose up -d`.

| What                                                         | Command                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Logs                                                         | `docker compose logs -f dashboard`                                              |
| Stop                                                         | `docker compose down`                                                           |
| After changing `package.json`                                | `docker compose run --rm install`                                               |
| Lint / types / format in Docker                              | `docker compose run --rm install npm run lint` (or `typecheck`, `format:check`) |
| Tests in Docker                                              | `docker compose run --rm install npm test`                                      |
| "Module not found" after adding a file (but the build works) | `docker compose restart dashboard`                                              |

Without Docker (Node.js 22.19 or newer 22.x installed): `npm ci`, copy `.env.example` to
`.env` and set `CORE_API_URL=http://localhost:8001`, then `npm run dev:dashboard` /
`npm run dev:widget`.

The commands on your laptop (lint, typecheck, test, build) also need **Node.js 22.19+**
(the test browser's `undici` needs it). `.npmrc` sets `engine-strict`, so `npm ci` stops
with `EBADENGINE` on an older Node. Fix: `nvm install 22` then `nvm use 22` (nvm-windows),
or install the latest v22 from nodejs.org, then run `npm ci` again.

## Folders

```
apps/dashboard    admin dashboard (Next.js)
apps/widget       chat widget + test page (Next.js)
packages/api      typed client for the backend, generated from its OpenAPI contract
```

## Calling the backend

The browser calls `/api/core/...` on the app itself; Next.js forwards it to core-service
(`CORE_API_URL`). So the browser never talks to the backend directly (no CORS needed).

```ts
import { createCoreClient } from "@nexora/api";

const core = createCoreClient();
const { data, error } = await core.GET("/v1/tenant/settings");
```

The request and response types come from the backend's contracts
(`docs/openapi/core.yaml` and `forms.yaml` in the backend repo; `createFormsClient()` for
forms-service). After a contract changes:

```powershell
npm run api:types
```

## Login (dashboard)

- Sign up at `/signup` (creates the company and its owner), then onboarding at `/onboarding`.
- The backend's **refresh token** is kept in an **httpOnly cookie** set by our own server
  routes `/api/auth/*` (register, login, refresh, logout); page code never sees it.
  The **access token** (15 minutes) is kept only in memory and renewed through
  `/api/auth/refresh` (after a reload, or when a call answers 401).
- Logged-in backend calls use `api` from `apps/dashboard/lib/api.ts` (adds the token).
- Details and reasons: [`docs/decisions/0002-dashboard-login.md`](docs/decisions/0002-dashboard-login.md).

## API keys and knowledge (dashboard)

- **Settings > API keys** (owners, admins): publishable keys (`pk_`, for the widget, only on
  the allowed domains) and secret keys (`sk_`, for servers). The full key is shown **once**
  after create or rotate; rotate and revoke stop the old key immediately.
- **Knowledge**: add websites and PDF/DOCX documents (uploaded straight to file storage),
  approve or reject them (owners, admins), new versions, delete. While a source is being
  processed the list refreshes itself every 5 seconds.
- Who sees what: `apps/dashboard/lib/roles.ts` (the backend checks the same rules).
- Details: [`docs/decisions/0003-dashboard-keys-and-sources.md`](docs/decisions/0003-dashboard-keys-and-sources.md).

## Learned answers (dashboard)

- **Knowledge > Learned answers** (`/knowledge/candidates`; owners, admins, knowledge
  editors): answers that agents offered when they resolved a ticket (backend B25).
- Edit the question or answer, then **approve** (it becomes a learned answer in Knowledge)
  or **reject**. A note is optional.
- Approve stays disabled while the answer has no question or contains personal data
  (shown as `<PHONE_NUMBER_1>` and a red warning); the backend checks the same.
- A learned answer becomes searchable once the ingestion worker has processed it (B16).
- Details: [`docs/decisions/0004-learned-answers-review.md`](docs/decisions/0004-learned-answers-review.md).

## Handing chats to a person (dashboard)

- **Switch it on per company:** Team and query types > "Hand-over to a person" (owners,
  admins). Every company starts with it off.
- **Team > Query types** (owners, admins): the kinds of questions the assistant hands over
  ("Billing", "Technical") and their specialists (owners and Handoff specialists). "General"
  catches everything else and cannot be deleted.
- **Available switch** (top bar; owners and Handoff specialists): new handed-over chats come
  to you only while it is on and the dashboard is open (it checks in every 30 seconds).
- **Handoff inbox** (`/handoff`; owners, admins, Handoff specialists): waiting and
  in-progress chats by query type, the visitor's question, Mira's summary and the live
  conversation; take a chat, reply, resolve (offer the answer to Learned answers), reopen,
  move to another type.
- **Widget:** once a chat is handed over (or the visitor presses "Talk to the team"), it
  shows who joined, the specialist's replies and "… has left the chat", checking every
  3 seconds.
- Hidden while `human_handoff` is in core's `HIDDEN_FEATURES`.
- Details: [`docs/decisions/0013-query-types-available-handoff-inbox.md`](docs/decisions/0013-query-types-available-handoff-inbox.md).

## How we work

- `main` is protected: every change goes through a pull request with 1 approval and a green `ci-passed`.
- Branch names: `feat/<TaskID>-short-name` (example: `feat/F02-login-onboarding`)
- Commit messages: `feat:`, `fix:`, `chore:`, `test:`, `docs:`
- One GitHub issue per task. Never commit secrets or `.env` files.

## Project board

All tasks are tracked as GitHub issues on the **Nexora.AI** board in the repo's **Projects** tab.
