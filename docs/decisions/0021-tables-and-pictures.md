# 0021: Tables and pictures as knowledge; pictures in answers

- **Status:** Accepted (Aarti, 2026-12-29). Backend decision 0041; Kiran reviews.
- **Why:** Companies keep price lists in Excel or CSV and have menus, maps and photos as
  pictures. Visitors who ask for a picture (or whose question a picture answers best) get
  it in the chat.

## Decision

1. **Knowledge** accepts CSV, Excel (XLSX), PNG, JPG and WebP next to PDF and Word
   (`DOCUMENT_TYPES`, `DOCUMENT_ACCEPT` in `lib/knowledge.ts`). The type is taken from the
   file name when the browser gives none or the wrong one (Windows reports a .csv as
   `application/vnd.ms-excel`); it is sent as `text/csv` to the backend **and** to storage
   (the upload link is signed for that type). Pictures over 10 MB are refused before upload.
2. **Widget:** an answer's `images` are shown under it. The link is asked for when the
   picture is shown (`GET /v1/chat/conversations/{id}/images/{source}` with the key and the
   conversation token), works for 1 hour, and is asked for again once if it stopped
   working. Click: full size in a new tab (`noopener noreferrer`). A picture that cannot be
   loaded is named with "the picture could not be loaded".
3. **Dashboard:** the conversation view (and the Handoff ticket) show the same pictures
   under the answer (`useImageLink`, cached 50 minutes).
4. API types regenerated from the backend contracts (core and chat).
