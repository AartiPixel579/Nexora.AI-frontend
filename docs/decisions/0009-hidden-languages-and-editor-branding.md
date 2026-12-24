# 0009 - Languages hidden; knowledge editors do not see Branding

- **Status:** Accepted (Aarti, 2026-12-24)
- **Backend decision:** 0030 update 2026-12-24 (new companies speak all five languages)

## Decision

- **Branding > Languages is hidden for now**, in Branding and in onboarding (one step). One
  switch brings it back: `LANGUAGES_SHOWN` in `components/branding/BrandingForm.tsx`. New
  companies get all five languages from core, so nothing needs choosing.
- **Knowledge editors do not see Branding** (new permission `viewBranding`: owner, admin,
  agent, viewer): no menu link, no home links or chatbot card, and the page says "Branding is
  managed by the owner and admins." They keep Knowledge (add, edit, delete, ask) without
  approving, and no API keys. The backend still lets every role read the settings (other
  screens use them); only changing them is limited to owners and admins, as before.
- Decision 0033 (roles decided by the owner) will replace this with a "see branding"
  permission per role.
