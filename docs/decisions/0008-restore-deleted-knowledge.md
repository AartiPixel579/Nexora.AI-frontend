# 0008 - Restoring deleted knowledge

- **Status:** Accepted (Aarti, 2026-12-24)
- **Backend decision:** 0034 (deleted knowledge can be restored for 30 days)

## Decision

- The badge says **Deleting** while the content is removed and **Deleted** once done (it no
  longer shows "Deleted" at once, as in #42).
- Under a deleted source: "Can be restored until 23 Jan 2027 (12 days left). After that it is
  removed permanently.", or "Cannot be restored..." with the removal date (`restoreText` in
  `lib/knowledge.ts`, from `removed_after` and `can_restore`).
- **Restore** (owner, admin, knowledge editor, while `can_restore` and no request waits) asks
  with a reason, like Delete (request kind `undelete`); owners and admins approve it in the
  row. The dialog warns that a website is read again from the site as it is now.
- The delete dialog says it can be restored for 30 days, then it is removed permanently.
- The bell's new item `source_removal_soon` links to `/knowledge?status=deleted`.
