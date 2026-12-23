# 0007 - Hiding unfinished features (demo)

- **Status:** Accepted (Aarti, 2026-12-23)
- **Backend decision:** 0031 (`HIDDEN_FEATURES` on core)

## Decision

- The dashboard reads `hidden_features` from `GET /v1/auth/me`; nothing is configured on Vercel.
- A hidden feature takes its permissions away from every role (`lib/roles.ts`,
  `HIDDEN_PERMISSIONS`): `forms` → Forms pages and link; `learned_answers` → Learned answers
  page, links and the home card. All pages, links and buttons already ask `can(...)`, so they
  follow without other changes.
- `agent_role` / `viewer_role`: those roles are not offered when adding a teammate or changing
  a role, and not explained on the Team page. A teammate who already has one keeps it (it
  stays shown in their role list).
- `human_handoff` has nothing to hide in the dashboard; the chatbot gets it as off from core.
