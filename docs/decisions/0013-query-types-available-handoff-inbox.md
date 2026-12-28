# 0013 - Query types, Available switch and Handoff inbox (0035 step 4)

- **Status:** Proposed (Kiran, 2026-12-28). Accepted when Aarti approves the PR.
- **Source:** the manager's request (backend decision 0035), the redesign screens "Team and
  query types" and "Handoff inbox"
- **Backend:** everything is merged (backend PRs #151, #152, #154, #155). The generated API
  types in this PR come from `core.yaml` and `chat.yaml` on backend `main`.

## Decision

### Part a: query types and Available (PR #52)

- **Team > Query types** (owners and admins, permission `manageQueryTypes`): a section below
  the team list. Each type shows its description, example question, number of open chats and
  its specialists. A dot shows each specialist's state: green "available" (the switch is on
  and the dashboard is open), amber "available, dashboard closed", grey "away".
- **Add / Edit:** name (50), "What it covers (one line)" (300, the assistant sorts by it),
  an optional example question (300) and the specialists. Only active owners and Handoff
  specialists can be chosen; admins cannot, because they may not read chats. The list of
  teammates loads only when the form opens.
- **General** comes last, says "for everything else", and cannot be deleted. Without
  specialists: "No specialists: the owners answer these chats."
- **Delete** asks first: "Its open chats move to General…". The limit of 20 types disables
  "Add query type" with a message. The backend's own messages are shown for its rules (a
  name already used, the limit).
- **Available switch** in the top bar, for owners and Handoff specialists (permission
  `answerHandoffs`): "Available" / "Away" (`PUT /v1/auth/me/availability`). While the
  dashboard is open it checks in at once, every 30 seconds and when the tab is shown again
  (`POST /v1/auth/me/heartbeat`); a missed check-in is ignored. New chats go only to people who
  are available and checked in within 2 minutes (backend 0035).
- **Hidden features (0031):** while `human_handoff` is hidden, neither the section nor the
  switch is shown, and nothing is called.

### Part b: Handoff inbox

- **Own page `/handoff`** ("Handoff inbox", Operate group, before Conversations) for owners,
  admins and Handoff specialists (permission `viewHandoffInbox`). The menu shows how many
  chats wait in your types (owners and specialists). The bell's "assigned to you" and
  "waiting" items open `/handoff?ticket=<id>`.
- **List:** tabs Waiting / In progress / Resolved, a query type filter, and "Only my types
  and my chats" (`mine=true`, ticked for Handoff specialists). Each row: type, reason ("Not in
  the knowledge", "Asked for a person", "Sensitive topic"), the visitor's question, who is
  answering or "Waiting for someone". Asked again every 5 seconds.
- **One chat:** the question, **Mira's summary**, and the conversation, which asks every 5
  seconds only for newer messages (`?after=`). Actions:
  - "Take this chat" (owners and specialists, when nobody has it): the visitor reads
    "… has joined the chat.";
  - the reply box (only for the person it is assigned to): the visitor reads it in the chat;
    "Use Mira's suggestion" when one exists;
  - "Resolve": "Offer my answer as knowledge" is ticked by default (it then waits in Learned
    answers); "My answer only fits this visitor's case" turns that off; an optional note;
  - "Reopen" (the person it was assigned to, owners and admins);
  - "Move to another type": it goes to an available specialist of that type, or waits.
    The backend's own messages are shown for its rules (resolved, not yours).
- **Admins** see the ticket, summary and actions, but not the conversation ("Only owners and
  Handoff specialists read the conversation."), as in the backend contract.
- Hidden, with its menu link, while `human_handoff` is hidden (0031).
