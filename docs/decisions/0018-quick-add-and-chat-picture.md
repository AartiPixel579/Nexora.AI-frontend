# 0018: Adding knowledge in fewer steps; the chat picture

- **Status:** Accepted (Aarti, 2026-12-28). **Backend:** decision 0039 (avatar).

## Adding knowledge

1. **Upload documents** opens the computer's file picker at once. Several files can be
   chosen.
2. After choosing, a small bar lists the files:
   - Each file is named from its file name; click the name to change it.
   - **← Back** closes the bar and uploads nothing.
   - **Add N documents** uploads them one after the other. A file that fails stays in the
     bar with the reason; the others are added.
3. **Add website** is one line: **← Back**, the address, **Add website**. `https://` is
   added when it is left out. The name is made from the address (`acme.com/help`) and can
   be changed later with ⋯ → Edit.
4. The "Add a source" card, with its Website/Document tabs, Name field and Close button, is
   gone (`AddSourceForm` removed).

## The chat picture (Branding › Identity)

1. **Chat picture:** "Nexora.ai mascot" or "Upload a picture". The upload box shows only for
   "Upload a picture".
2. Choosing the mascot keeps the uploaded picture. The page says so, and switching back
   needs no new upload. The change sends `avatar` only when it differs from the saved
   choice, and never removes the logo.
3. "Upload a picture" without a picture cannot be saved; the page says why.
4. The live preview, the home page preview and the widget show the mascot in the chat
   header when no picture is used.

## Where else a Back or Cancel is needed (to do one by one)

- Write an answer (Learned answers, Conversations): no Cancel.
- ⋯ → Edit on a source: no Back.
- ⋯ → New version of a document: saves as soon as the file is chosen; it should get the
  same Back bar as Upload documents.
- Branding already has Discard changes. Add teammate, Add role, Create key and the confirm
  dialogs already have Cancel.
