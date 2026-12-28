# 0012 - Learned answers page (0035 step 6)

- **Status:** Accepted (Aarti, 2026-12-28)
- **Source:** the manager's BRD (screen 8 "Learned answers", roles table) and mockup screen
  "Learned answers"; backend decisions 0013 (with its 2026-12-28 update) and 0035
- **Backend:** needs the backend PR "learned answers: owners and admins approve, answered_by"
  (contract change in `core.yaml`, Kiran reviews). Merge that first, then run
  `npm run api:types` (the generated types in this PR already include it).

## Decision

- **Own page `/learned-answers`** in the Operate group. The old `/knowledge/candidates`
  forwards there; the Knowledge page no longer links to it (the menu does). The bell's
  "A learned answer is waiting for review" opens the new page.
- **The loop is explained at the top** in four steps: the assistant can't answer and hands
  off by query type, a specialist replies from the handoff inbox, you review it here, it
  joins knowledge.
- **Tabs** Waiting for review · N / Approved / Rejected (no "All"). Empty state on the first
  tab: "When your team answers a handed-off question, it shows up here for review."
- **Cards:** the query type badge (when the ticket has one, from 0035), "Answered by
  {name} · {date}" (`answered_by`; older answers show only the date), the question in quotes,
  the answer, the personal-data warning, and **Reject / Edit / Approve and add to knowledge**.
- **Roles (BRD):** owners and admins approve and reject; knowledge editors see and edit, with
  "An owner or admin approves it into Knowledge." Permission `approveCandidates`. The menu
  shows how many wait, only to owners and admins.
- **Not in this version** (0035): "Asked N times". The list stays empty until handoff
  (0035 steps 2-5) creates tickets that specialists resolve.
