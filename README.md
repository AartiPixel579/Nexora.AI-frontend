# Nexora.AI — Frontend

Frontend for the Nexora.AI multi-tenant AI chatbot platform:
- Admin dashboard for client companies (login, onboarding, branding, API keys, knowledge sources, reviews, forms, analytics)
- Chat widget test page

Stack: Next.js + TypeScript + Tailwind CSS. Backend API: https://github.com/AartiPixel579/Nexora.AI-backend

## How we work
- `main` is protected: every change goes through a pull request with 1 approval.
- Branch names: `feat/<TaskID>-short-name` (example: `feat/F02-login-onboarding`)
- Commit messages: `feat:`, `fix:`, `chore:`, `test:`, `docs:`
- One GitHub issue per task. Never commit secrets or `.env` files.

## Project board
All tasks are tracked as GitHub issues on the **Nexora.AI** board in the repo's **Projects** tab.