# 0020: Install needs a website before the code; developer keys are secret keys; names when adding knowledge

- **Status:** Accepted (Aarti, 2026-12-29). Updates 0017 (Install) and 0018 (adding knowledge).

## Install › Add to your website

1. **Step 2, the code.**
   - Step 2 always shows the code box. Until the website key is made (or replaced), it shows an
     example with `data-key="pk_live_..."`, and Copy is off.
   - The real code appears once there is at least one website.
   - "Get the code" only appears with at least one website. Until then the step says "Add at least
     one website in Step 1 first."
   - A key that exists with no websites gives no code. An empty list would block every website.
2. **Step 3, Check installation.**
   - The button is off until there is a website.
   - A note explains what it checks: whether the chat has been seen live, meaning the last time the
     website key was used.
   - Result when found: "✓ Found on <websites> · last seen <time>".
   - Result otherwise: "Not seen yet — paste the script on your website and open a page."

## Install › Developer keys

1. **New secret key** asks for a name only. There is no Publishable/Secret choice and no domains:
   website keys belong to "Add to your website".
2. **The keys table (mockup).**
   - Columns: Name (with the websites of a website key), a Type badge (Secret / Website), Key
     (`sk_…xxxx`), and Created · last used.
   - Each row has a ⋯ menu with Edit, Rotate and Revoke. Rotate and Revoke are each confirmed, so no
     red Revoke button sits on every row.
   - The new or rotated key is still shown once (SecretOnce).

## Knowledge

1. **Add website.**
   - The line has a **Name** field for how the website shows in the list.
   - It is filled in from the address until you type your own, and a name is needed.
2. **Upload documents.** Each chosen file has a visible **Name** field, filled in from the file
   name, that can be changed before adding.

## Update 2026-12-29: Knowledge filters and the analytics time zone

1. **Knowledge filters.** The tab bar (All sources / Waiting for approval / Failed, with counts) from
   0017 is removed. The **Status** dropdown is back, with every status, Failed included. It sits on
   one line with Search sources and Type.
2. **Analytics time zone.** Analytics › Conversations by day now sends the browser's UTC offset
   (`tz=+05:30`) instead of the zone name. Chrome in India reports `Asia/Calcutta`, which the core
   image (no time zone data) refused with "Invalid input" (backend 0038 update).

## Update 2026-12-29 (2): no Away switch; the approver's role; one registration per company

1. **No Available/Away switch.** The switch is removed from every dashboard.
   - Specialists check in while the dashboard is open, and that is what routing uses (backend
     0040).
   - The query-type list shows specialists as **online** or **offline**.
   - The Handoff inbox shows the handed-over chat to everyone who has the inbox, Admins included
     (backend 0033 update).
2. **The approver's role.** Knowledge › Added · approved now reads "Approved by Aarti Goyal
   (Owner)", with the approver's role at the time in brackets.
3. **One registration per company.** Sign-up shows the backend's message next to Company name
   when the company is already registered (backend 0040).
