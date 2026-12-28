# 0017: A compact dashboard, like the redesign mockup

- **Status:** Accepted (Aarti, 2026-12-28). The manager found too much scrolling.
- **Mockup:** `Nexora.ai_redesign_all_screens.html`. **Backend:** decision 0038 (search,
  analytics per day, answer rate).

## Decision

1. **Every page:**
   - No top bar on large screens: the bell sits in the menu, right of the logo. Phones keep
     the top bar.
   - Tighter page header (28 px title), card padding 20 × 16 px, 16 px between blocks.
   - PageHeader keeps its actions on the title's line.
   - Menu: "Team" is now **Team and query types**.
2. **Available / Away:** shown only to Handoff specialists, in the menu (Aarti: unnecessary
   for owners now). Owners still answer in the Handoff inbox.
3. **Home:**
   - "<bot> is live on <first website> and answering in N languages".
   - Buttons: **Try the widget** (Branding preview) and **Install on another site**.
   - A fifth setup step, **Set up handoff** (query types with people), shown only when
     handoff is on.
   - Cards: **Widget** (Live, websites, last used), Knowledge, **Open handoffs** (or
     conversations this month without handoff), Learned answers.
   - Unanswered questions get **Write an answer** (opens Learned answers ›
     Unanswered questions, `?tab=unanswered`).
   - A compact live preview.
4. **Knowledge:**
   - Buttons and a Settings link at the top right.
   - Status tabs with counts: **All sources / Waiting for approval / Failed**.
   - **Search sources**, then a small Type filter.
   - Rows:
     - Short lines: name, then address or file and the version. "Version N still answers"
       is shown on the same line.
     - Short dates ("Dec 23, 3:18 PM"). Pieces as a number.
     - "Added · approved" as "Laxmi (Knowledge editor)" with "Approved by Aarti" underneath;
       the full text with dates shows on hover.
     - The failure reason is short and red.
   - The "Processing… this list updates by itself" line is gone (the list still refreshes).
   - Approved "made live again / restored" requests are no longer shown on the row; they
     are in History. Waiting requests stay, compact. Deleted sources and refused requests
     keep one short line.
5. **Conversations:**
   - One list card with **Search questions and answers** and small chips.
   - Compact rows.
   - The date filter is small, in the header; **Clear** shows only when a filter is set.
6. **Install:**
   - **Add to your website** shows three steps:
     1. Websites, saved at once on the website (publishable) key. The first website creates
        that key.
     2. The code to paste. It is shown only right after the key is made, or with
        **Get the code** (which replaces the key, after a confirmation). The backend keeps
        only a fingerprint of keys.
     3. Check it's working (the key's last use, with **Check installation**).
   - **Developer keys** holds the full key list as before.
7. **Analytics:**
   - The period selector sits at the top right.
   - One row of six totals: Conversations, Messages, Avg. answer time, Unanswered, Handed
     to a person, Answer rate.
   - **Conversations by day**:
     - One series of thin bars in the browser's time zone, so it has no legend.
     - Hovering a day shows its numbers.
     - Screen readers get a table of the same numbers.
   - Unanswered questions get Add knowledge and Write an answer.
   - The plan card moves to the bottom.
   - Not built: "Handoffs by query type", because there is no data for it yet.
