# 0014 - Clean Team and Branding, suggested questions, languages badge

- **Status:** Accepted (Aarti, 2026-12-28)
- **Source:** the manager's mockup (Team and query types, Branding, Widget) and BRD; backend
  decision 0036 (suggested questions)
- **Backend:** needs backend PR "suggested questions" (0036) merged first for the questions to
  be saved; without it the backend ignores the new field and everything else works.

## Decision

- **Team is a table:** Person (name, email, last login), Role, Query types (0035), Status
  (Active / Temporary password / Deactivated) and every action in the row's **⋯ menu**:
  Change role (a small dialog), Reset password, Deactivate or Reactivate. There is no
  "Delete": deactivating keeps the person's history and audit trail (agreed with Aarti).
  The page is "Team and query types" (just "Team" while handoff is hidden); query types
  first, then the team, then the roles. `components/RowMenu.tsx` is shared with Knowledge.
- **Branding > Look:** one **Brand colour** and a **Light / Dark** theme; the bubble,
  background and text colours are worked out from them (`lib/brand-colors.ts`), with
  **"Advanced colours"** to change each one and a **text contrast** check (WCAG 4.5:1). The
  widget still gets the same four colours.
- **Branding > Greeting:** **Suggested questions**, up to 3, as chips with × and
  "+ Add question" (no duplicates). **Reset to defaults** puts the default look and greeting
  in the form; nothing is saved until "Save and publish". The preview has **Open / Closed**.
- **Widget:** the suggested questions as chips under the welcome; tapping one sends it, and
  they go away once the chat has started. A **🌐 EN · HI · ES · FR · DE** badge under the
  assistant's name; tapping it says "Write in any of these languages … I reply in the same
  one." Nothing to choose: the chat already answers in the visitor's language (0030).
- **Knowledge history:** a newest version that never went live (it failed) offers
  **"Read again"** instead of "Make live".
