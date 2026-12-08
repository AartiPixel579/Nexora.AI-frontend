"use client";

/** Which languages the chatbot speaks, and which one it starts in (F02). */
import { useId, useState } from "react";

import { Button } from "../ui";

/** Shown as tick boxes; any other code (e.g. "pt-BR") can be added below. */
export const COMMON_LANGUAGES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  bn: "Bengali",
  ta: "Tamil",
  te: "Telugu",
  mr: "Marathi",
  gu: "Gujarati",
  kn: "Kannada",
  ml: "Malayalam",
  pa: "Punjabi",
  ur: "Urdu",
  ar: "Arabic",
  es: "Spanish",
  fr: "French",
  de: "German",
};

/** Same rule as the backend: "en", "hin" or "pt-BR". */
const LANGUAGE_CODE = /^[a-zA-Z]{2,3}(-[a-zA-Z]{2})?$/;

export function languageName(code: string): string {
  return COMMON_LANGUAGES[code] ?? code;
}

type Props = {
  languages: string[];
  defaultLanguage: string;
  onChange: (languages: string[], defaultLanguage: string) => void;
  disabled?: boolean;
  errors?: { languages?: string; default_language?: string };
};

export function LanguagesField({ languages, defaultLanguage, onChange, disabled, errors }: Props) {
  const selectId = useId();
  const otherId = useId();
  const [other, setOther] = useState("");
  const [otherError, setOtherError] = useState<string | null>(null);

  const choices = [...Object.keys(COMMON_LANGUAGES), ...languages].filter(
    (code, index, all) => all.indexOf(code) === index,
  );

  function toggle(code: string, on: boolean) {
    const next = on ? [...languages, code] : languages.filter((item) => item !== code);
    // The default must stay one of the chosen languages
    const nextDefault = next.includes(defaultLanguage) ? defaultLanguage : (next[0] ?? "");
    onChange(next, nextDefault);
  }

  function addOther() {
    const code = other.trim();
    if (!LANGUAGE_CODE.test(code)) {
      setOtherError('Use a language code like "pt" or "pt-BR".');
      return;
    }
    setOtherError(null);
    setOther("");
    if (!languages.includes(code)) toggle(code, true);
  }

  return (
    <fieldset className="flex flex-col gap-4" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-slate-700">Languages</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {choices.map((code) => (
          <label key={code} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={languages.includes(code)}
              onChange={(event) => toggle(code, event.target.checked)}
            />
            {languageName(code)} <span className="text-slate-400">({code})</span>
          </label>
        ))}
      </div>
      {languages.length === 0 ? (
        <p className="text-sm text-red-700">Choose at least one language.</p>
      ) : null}
      {errors?.languages ? <p className="text-sm text-red-700">{errors.languages}</p> : null}

      <div className="flex items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={otherId} className="text-sm text-slate-700">
            Other language code
          </label>
          <input
            id={otherId}
            value={other}
            placeholder="pt-BR"
            onChange={(event) => setOther(event.target.value)}
            className="w-32 rounded-md border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <Button type="button" variant="secondary" onClick={addOther} disabled={!other.trim()}>
          Add
        </Button>
      </div>
      {otherError ? <p className="text-sm text-red-700">{otherError}</p> : null}

      <div className="flex flex-col gap-1">
        <label htmlFor={selectId} className="text-sm font-medium text-slate-700">
          Default language
        </label>
        <select
          id={selectId}
          value={defaultLanguage}
          onChange={(event) => onChange(languages, event.target.value)}
          className="w-60 rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          {languages.map((code) => (
            <option key={code} value={code}>
              {languageName(code)}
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
