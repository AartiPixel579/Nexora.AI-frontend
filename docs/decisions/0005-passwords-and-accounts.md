# 0005 - Dashboard: passwords, profile, forgot password, team resets

Status: accepted
Date: 2026-12-23
Backend: decision 0029 (core-service) - the rules and endpoints this screen uses

## Context

Teammates got a password from their owner/admin and could never change it; nobody could
reset a forgotten password; there was no profile; a deactivated teammate could not come
back; and weak passwords were accepted.

## Decision

- **Password rules as a live checklist** (`lib/password.ts`, `PasswordChecklist`): at least
  8 characters, an uppercase letter, a lowercase letter, a number and a symbol. Every form
  that sets a password shows it and keeps its button disabled until every rule is met. The
  backend checks again (also "not common" and "not like your name or email"); its message is
  shown next to the field.
- **Temporary passwords:** when `/v1/auth/me` says `must_change_password`, `RequireAuth`
  shows only "Choose your own password" (current password, new one twice) and Log out.
- **Change password** goes through our own route `POST /api/auth/change-password`, like
  login: the backend returns new tokens and the new refresh token must go into the httpOnly
  cookie, which only our server can set.
- **Forgot password:** "Forgot password?" on the login page, `/forgot-password` (same answer
  for every email) and `/reset-password?uid=...&token=...` (from the email). Both call core
  directly through the `/api/core` rewrite; no cookie is involved.
- **Profile** (`/settings/profile`, the name in the top bar links there, every role): email,
  role and company, change your name, change your password.
- **Team page:** "Reset password" (temporary password with the checklist) and "Reactivate"
  for deactivated teammates (owners only by owners, as in the backend), and a "Temporary
  password" badge.

## Consequences

- Changing your own email is not offered yet (needs a confirmation email; later).
- The reset link points at `DASHBOARD_URL` set on core; the dashboard needs no new setting.
