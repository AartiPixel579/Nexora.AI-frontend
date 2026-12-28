# 0016: Roles and permissions page

- **Status:** Accepted (Aarti, 2026-12-28)
- **Backend:** decision 0033, roles decided by the owner

## Context

The manager asked that the owner decides what each role can do. The backend now keeps the
permissions per role, can add roles of a company's own, and sends the logged-in user's
permissions in `Me.permissions` (and in the token as `perms`).

## Decision

1. **Manage > Roles and permissions** (`/settings/roles`) is for owners only. On the left are
   the roles (Owner, Admin, Knowledge editor, Handoff specialist, then the owner's own) with
   "Default", "Changed" or "Your role" and the number of people. On the right are the selected
   role's permissions as tick boxes, grouped as `GET /v1/permissions` groups them.
2. Ticking a permission also ticks what it needs (Edit needs See). Unticking one also unticks
   what needs it. This is the same rule the backend checks.
3. Ready-made roles keep their name and have **Reset to defaults** once changed. Roles the
   owner made can be renamed, and can be deleted once nobody has them. **Add role** takes a
   name and the permissions of an existing role to start from (up to 20 roles).
4. The Owner role is shown but cannot be changed.
5. `usePermissions()` follows `Me.permissions`: each dashboard permission maps to one backend
   permission (`BACKEND` in `lib/roles.ts`). The old role lists (`RULES`) stay as the defaults
   for sessions without permissions. The following stay with owners whatever is ticked:
   website reading, sources in the chat, and roles. Hidden features (0031) still hide their
   pages.
6. **Team:** a role the owner made shows its own name. The pickers offer the ready-made roles
   and then the owner's own, which are sent as `role_id`. A ready-made role the owner changed
   says so instead of its default description. The Roles card links to the new page.
7. Changes reach teammates at their next sign-in or within 15 minutes (token refresh). The
   page says so.
