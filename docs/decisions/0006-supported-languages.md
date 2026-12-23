# 0006 - Five languages in Branding

- **Status:** Accepted (Aarti, 2026-12-23)
- **Backend decision:** 0030 (core accepts only en, hi, de, es, fr)

## Decision

- Branding → Languages shows five tick boxes: English, Hindi, German, Spanish, French. The
  "Other language code" box is gone.
- The list lives in `components/branding/LanguagesField.tsx` (`SUPPORTED_LANGUAGES`); the type
  `Language` comes from the contract (`core.yaml` → `Language`), so TypeScript refuses any
  other code.
- Chosen languages are sent in the list's order; the default is always one of them, and the
  form cannot be saved with none ticked.
