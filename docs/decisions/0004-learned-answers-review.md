# 0004 - Dashboard: reviewing learned answers (F07)

Status: accepted
Date: 2026-12-08

## Context

When agents resolve a ticket, they can offer their answer as knowledge (backend B25,
`/v1/knowledge-candidates`). A knowledge editor must check each one before the chatbot
can give it to every end user. A wrong approval spreads a wrong or personal answer, so
the screen must make the risky cases obvious.

## Decision

1. **Page `/knowledge/candidates` ("Learned answers")**, next to Knowledge, linked from
   the top bar, the Knowledge page and a home card with the number waiting. Roles: owner,
   admin, knowledge_editor (`reviewCandidates` in `lib/roles.ts`, the contract's
   `x-roles`); other roles see "no access" and no request is made.
2. **Pending first:** the status filter starts on "Waiting for review" (also: added to
   knowledge, rejected, all), with paging.
3. **Edit before approving:** question and answer are edited in place; only changed fields
   are sent (`PATCH`). The backend scans the new text again, and the card shows the result.
4. **Approve is disabled** (with the reason shown) while the question is empty or the
   answer contains personal data. Personal data types are named in plain words ("a phone
   number"). The backend checks the same again: its `422` message is shown; a `409`
   (someone else reviewed it first) explains that and reloads the list.
5. **Approve and reject ask for confirmation** with an optional note (`ConfirmDialog`).
   Reject is the red button and cannot be undone. After approve, a link leads to Knowledge.
6. **Both lists are refreshed** after approve/reject/edit (`onSettled`): candidates, and
   knowledge sources (the new learned answer appears there at once).

## Consequences

- An approved learned answer shows as "Queued" in Knowledge until the ingestion worker
  handles learned answers (B16); the Knowledge list keeps refreshing every 5 seconds
  while it waits.
- No new libraries.
