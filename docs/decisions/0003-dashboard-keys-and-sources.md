# 0003 - Dashboard: API keys and knowledge sources (F03)

Status: accepted
Date: 2026-12-08

## Context

F03 lets a client company manage its API keys (backend B11) and the knowledge its chatbot
answers from (backend B13) without help from us. Both are risky to get wrong: a leaked
secret key gives access to the company's data, and an unreviewed document could make the
chatbot say wrong things.

## Decision

1. **Roles in one place** (`lib/roles.ts`), the same rules as the backend:
   API keys for owners and admins; sources visible to owners, admins, knowledge editors and
   viewers; add / edit / new version / delete for owners, admins and knowledge editors;
   approve / reject only for owners and admins. Pages, links and buttons follow it; the
   backend still checks every call.
2. **A key is shown only once**, in memory, right after create or rotate, with a Copy button
   (browser clipboard) and a clear warning; "I have saved it" removes it from the page. The
   list only shows `prefix…last4`.
3. **Rotate and revoke ask for confirmation** and say that the old key stops working at once.
4. **Allowed domains** accept a pasted address (`https://Shop.Example.com/contact`) and turn
   it into the host the backend wants (`shop.example.com`); a publishable key without
   domains gets a warning, because the widget would be refused everywhere.
5. **Documents** use the same upload pattern as the logo (shared `lib/upload.ts`): upload
   link -> `PUT` to file storage -> create the source (or new version) with `object_key`.
   Only PDF and DOCX are accepted here; the **size limit is left to the backend** (its
   message is shown) until the 25 MB / 50 MB decision is made.
6. **Watching the status:** while any listed source is `approved`, `ingesting` or `deleting`,
   the list refreshes every 5 seconds and says so; when nothing is moving it stops.
7. **409 conflicts** (someone else acted first) get a plain message and the list is loaded
   again, so the page always shows the current state.
8. **Learned answers** are listed but read-only here; their review screens come later.

## Consequences

- Without the ingestion worker running locally, approved sources stay "Queued"; the status
  moves when Kiran's worker (B14-B16) reports progress.
- A shared `ConfirmDialog` and `Pagination` are now available for later screens.
