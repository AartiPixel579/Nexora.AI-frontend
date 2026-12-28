# 0010 - The manager's mockup look (part 1: frame and Home)

- **Status:** Accepted (Aarti, 2026-12-28)
- **Source:** the manager's mockup "Nexora.ai admin console and widget redesign" (10 screens)

## Decision

- **Only the look of what exists changes.** Screens and parts of the mockup that we do not have
  (handoff inbox, query types, plan page, avatar choice, suggested questions, installation
  check, sample names like "Mira") are not added; they come after the demo.
- **Colours** (`globals.css` `@theme`, names `nx-*`): light page `#F4F7F9`, text `#0F1C24`,
  white cards with a `#DCE5EA` border, teal buttons and links `#0E7C86`, dark navy menu
  `#0B1D24` with the active page `#16424D`. **Dark mode stays** (the switch in the menu): the
  same shapes on navy, cyan `#2FD8E0` buttons.
- **Fonts:** Inter (text) and Space Grotesk (headings), loaded with `next/font/google` (no new
  library; Next.js downloads them at build time and serves them from our site).
- **Menu** (`AppShell`): navy in both themes, grouped as in the mockup - Overview (Home), Set
  up (Knowledge, Forms, Branding, Install), Operate (Conversations, Learned answers), Manage
  (Analytics, Team). Empty groups are left out; roles and hidden features (0031) still decide
  which links show. Bottom: colour theme, your initials, name (link to Profile), role, Log out.
- **Names:** "API keys" is called **Install** (same page and address for now). "Team" stays
  (no query types yet).
- **Home:** greeting with the first name; Setup progress (Brand it, Add knowledge, Install,
  Test it - only the steps the role can open, ticked from real data); status cards
  (Knowledge ready / failed, conversations and unanswered this month, learned answers to review
  when shown); the questions the chatbot could not answer this month; the live preview.
- **Shared pieces** (`components/ui.tsx`): buttons, fields, cards and a new `PageHeader` in
  the mockup's style, so the other pages follow as they are restyled.

## Next parts (one PR each)

2. Knowledge (table, tabs, search; a settings area with "Show sources to visitors" and
   "Website reading", moved from Branding) and Branding (sections, sticky preview, save bar).
3. Install (the API keys page as steps + developer keys) and Team.
4. Conversations, Analytics and the chat widget.
