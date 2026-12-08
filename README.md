# Nexora.AI — Frontend

Frontend for the Nexora.AI multi-tenant AI chatbot platform:

- **Dashboard** (`apps/dashboard`, port 3000): for client companies — login, onboarding, branding,
  API keys, knowledge sources, reviews, forms, analytics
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

| What                            | Command                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------- |
| Logs                            | `docker compose logs -f dashboard`                                              |
| Stop                            | `docker compose down`                                                           |
| After changing `package.json`   | `docker compose run --rm install`                                               |
| Lint / types / format in Docker | `docker compose run --rm install npm run lint` (or `typecheck`, `format:check`) |

Without Docker (Node.js 22 installed): `npm ci`, copy `.env.example` to `.env` and set
`CORE_API_URL=http://localhost:8001`, then `npm run dev:dashboard` / `npm run dev:widget`.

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

The request and response types come from the backend's contract
(`docs/openapi/core.yaml` in the backend repo). After the contract changes:

```powershell
npm run api:types
```

## How we work

- `main` is protected: every change goes through a pull request with 1 approval and a green `ci-passed`.
- Branch names: `feat/<TaskID>-short-name` (example: `feat/F02-login-onboarding`)
- Commit messages: `feat:`, `fix:`, `chore:`, `test:`, `docs:`
- One GitHub issue per task. Never commit secrets or `.env` files.

## Project board

All tasks are tracked as GitHub issues on the **Nexora.AI** board in the repo's **Projects** tab.
