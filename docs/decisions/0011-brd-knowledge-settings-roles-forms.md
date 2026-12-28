# 0011 - BRD: knowledge settings, role names, no Forms (UI part 2)

- **Status:** Accepted (Aarti, 2026-12-28)
- **Source:** the manager's BRD "Nexora.ai AI chat assist, screen by screen" and Aarti's review
  of UI part 1 (decision 0010)
- **Backend:** no API change. Same contract (`core.yaml`), same role values, same settings.

## Decision

- **Knowledge settings leave Branding.** "Website reading" (depth and pages, backend 0025) and
  "Sources in the chat" (`show_sources`, backend 0032) are about knowledge, not looks. They
  are now **Knowledge > Settings** (`/knowledge/settings`), a tab next to **Sources**. Owner,
  admin and knowledge editors can look; only the owner changes them (same as the backend).
  Website reading stays one setting for the whole company for now; the BRD's per-website
  depth and pages need a backend change and come after the demo.
- **Knowledge is a table** (name, type, status, pieces, version). Approve and Reject stay on
  the row; Preview, History, Edit, a new version, Restore and **Delete** are in the row's
  "More actions" menu. Delete still asks for confirmation and a reason.
- **Branding** is grouped as **Identity** (company name, logo), **Look** (colours) and
  **Greeting** (assistant name, welcome message, subtitle), with the live preview kept in view
  and a save bar ("Unsaved changes", "Save and publish", "Discard changes") that stays at the
  bottom while there are changes. BRD names: **Assistant name** (was Chatbot name) and
  **Subtitle** (was Tagline). The fields sent to the API are unchanged
  (`chatbot_name`, `tagline`).
- **Roles, dashboard only for now:**
  - `agent` is shown as **Handoff specialist** everywhere (team, profile, conversations).
  - `viewer` is **not a role any more**: never offered, and it opens no pages. An old account
    that still has it shows "Viewer (no longer used)" in Team until someone changes it.
  - The backend keeps both values until the roles work (backend 0033) renames or removes them;
    `HIDDEN_FEATURES` (`agent_role`, `viewer_role`) keeps working as before.
- **Forms are not part of the product now.** The Forms page, its menu link, its permissions and
  `lib/forms.ts` are removed from the dashboard. Aarti's plan for later (her task, not
  Kiran's): while a website is crawled, Nexora **finds the forms** on it (OCR reads the fields),
  and the dashboard offers each found form to **preview and download**. That needs its own
  decision and API first. The forms plumbing that is not a screen (`/api/forms` forwarding,
  `FORMS_API_URL`, the forms client in `packages/api`) stays until that decision, so nothing on
  Vercel or Railway has to change now.

## Not in this part

Install (two tabs) and Team (UI part 3); Conversations, Analytics and the widget (part 4);
brand colour with derived colours, avatar choice, suggested questions, handoff inbox, query
types, plan page.
