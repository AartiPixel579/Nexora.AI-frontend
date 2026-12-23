"use client";

/** Which languages the chatbot speaks, and which one it starts in (F02, decision 0030). */
import { useId } from "react";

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
  const selectId = useId();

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
        The chatbot speaks these five languages. Tick the ones your visitors use.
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

      <div className="flex flex-col gap-1">
        <label htmlFor={selectId} className="text-sm font-medium text-slate-700">
          Default language
        </label>
        <select
          id={selectId}
          value={defaultLanguage}
          onChange={(event) => onChange(languages, event.target.value as Language)}
          className="w-60 rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          {languages.map((code) => (
            <option key={code} value={code}>
              {SUPPORTED_LANGUAGES[code]}
            </option>
          ))}
        </select>
        {errors?.default_language ? (
          <p className="text-sm text-red-700">{errors.default_language}</p>
        ) : null}
      </div>
    </fieldset>
  );
}
