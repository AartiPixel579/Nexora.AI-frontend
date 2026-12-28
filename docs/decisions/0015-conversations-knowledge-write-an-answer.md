# 0015 - Conversations and Knowledge like the mockup, "Write an answer", no language badge

- **Status:** Accepted (Aarti, 2026-12-28)
- **Source:** the manager's mockup (Conversations, Knowledge, Learned answers) and Aarti's
  review; backend decision 0037 (write an answer; unanswered answers in chat-service)
- **Backend:** needs backend PR "write an answer (0037)" merged first (types already
  regenerated here).

## Decision

- **Conversations** in two panes. Left: the chips **All / Unanswered / Handed off /
  Resolved** and the **date filter** (kept, Aarti), then cards with date · language, "N
  unanswered" (or Answered / Handed off / Resolved), the visitor's first question and
  "N messages · website chat". Right: the conversation, visitor left and answers right, the
  sources as chips; an answer the assistant could not give is marked **Unanswered** with
  **Write an answer** (owner; it goes to Learned answers) and **Add knowledge**. The
  "From where" and "Status" dropdowns are gone; search, "Hand off" and "Mark resolved" are
  not built (no endpoints).
- **Knowledge** as in the mockup: **Add website** and **Upload documents** open the add form
  on the right tab; the table has Source (type badge WEB / PDF / DOC / Q&A, name, address or
  file, version) · Status · Pieces · Last read · Added · approved · actions; a failed website
  has **Retry**. Filters: our **Status** (kept) and **Type**; no extra tabs.
- **Learned answers** gets the tab **Unanswered questions** (after "Waiting for review"): the
  last 30 days' unanswered questions, most asked first, with "Asked N times · last …" and
  **Write an answer**, or "Answer waiting for review" / "Answered" when there is one. A
  written answer waits for review like a handoff answer; owners and admins approve it into
  Knowledge. Owners, admins and knowledge editors can write (`writeAnswers`).
- **The 🌐 language badge is removed** from the widget and the Branding preview (decision
  0014); Aarti discusses how to show languages with the manager.
