"use client";

/**
 * Which languages the chatbot speaks (F02, decision 0030). There is no "default language" to
 * choose: the chat follows the language the visitor writes in (0030 update). The settings
 * still need a valid `default_language` (used before the visitor writes anything clear): it
 * stays the current one while it is ticked, otherwise it becomes the first ticked language.
 */
import type { Language } from "@/lib/api";

/** The only languages the chatbot speaks (decision 0030); the backend refuses any other. */
export const SUPPORTED_LANGUAGES: Record<Language, string> = {
  en: "English",
  hi: "Hindi",
  de: "German",
  es: "Spanish",
  fr: "French",
};

const CODES = Object.keys(SUPPORTED_LANGUAGES) as Language[];

export function languageName(code: string): string {
  return SUPPORTED_LANGUAGES[code as Language] ?? code;
}

type Props = {
  languages: Language[];
  defaultLanguage: Language | "";
  onChange: (languages: Language[], defaultLanguage: Language | "") => void;
  disabled?: boolean;
  errors?: { languages?: string; default_language?: string };
};

export function LanguagesField({ languages, defaultLanguage, onChange, disabled, errors }: Props) {
  function toggle(code: Language, on: boolean) {
    // Kept in the list's order, so the request does not depend on the clicking order
    const next = CODES.filter((item) => (item === code ? on : languages.includes(item)));
    // The default must stay one of the chosen languages
    const nextDefault =
      defaultLanguage && next.includes(defaultLanguage) ? defaultLanguage : (next[0] ?? "");
    onChange(next, nextDefault);
  }

  return (
    <fieldset className="flex flex-col gap-4" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-slate-700">Languages</legend>
      <p className="text-xs text-slate-500">
        Tick the languages your visitors use. The chatbot answers in the language each visitor
        writes in: after &quot;Hallo&quot; it continues in German.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CODES.map((code) => (
          <label key={code} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={languages.includes(code)}
              onChange={(event) => toggle(code, event.target.checked)}
            />
            {SUPPORTED_LANGUAGES[code]} <span className="text-slate-400">({code})</span>
          </label>
        ))}
      </div>
      {languages.length === 0 ? (
        <p className="text-sm text-red-700">Choose at least one language.</p>
      ) : null}
      {errors?.languages ? <p className="text-sm text-red-700">{errors.languages}</p> : null}
      {errors?.default_language ? (
        <p className="text-sm text-red-700">{errors.default_language}</p>
      ) : null}
    </fieldset>
  );
}
