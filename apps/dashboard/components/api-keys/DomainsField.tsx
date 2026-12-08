"use client";

/**
 * The website domains a publishable key may be used on (F03). The client can paste a full
 * address ("https://www.acme.com/contact"); it is turned into the host the backend wants.
 */
import { useId, useState } from "react";

import { toHost } from "@/lib/api-keys";

import { Button } from "../ui";

type Props = {
  domains: string[];
  onChange: (domains: string[]) => void;
  disabled?: boolean;
  error?: string;
};

export const MAX_DOMAINS = 20;

export function DomainsField({ domains, onChange, disabled, error }: Props) {
  const inputId = useId();
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function add() {
    const host = toHost(value);
    if (!host) {
      setProblem("Enter a website domain like www.acme.com (no path, port or *).");
      return;
    }
    if (domains.length >= MAX_DOMAINS && !domains.includes(host)) {
      setProblem(`At most ${MAX_DOMAINS} domains per key.`);
      return;
    }
    setProblem(null);
    setValue("");
    if (!domains.includes(host)) onChange([...domains, host]);
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        Allowed website domains
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          value={value}
          disabled={disabled}
          placeholder="www.acme.com"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault(); // add the domain, do not submit the form
              add();
            }
          }}
          className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
        <Button variant="secondary" onClick={add} disabled={disabled || !value.trim()}>
          Add domain
        </Button>
      </div>
      {problem ? <p className="text-sm text-red-700">{problem}</p> : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {domains.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Allowed domains">
          {domains.map((domain) => (
            <li
              key={domain}
              className="flex items-center gap-1 rounded-full bg-slate-100 py-1 pr-1 pl-3 text-sm"
            >
              {domain}
              <button
                type="button"
                aria-label={`Remove ${domain}`}
                disabled={disabled}
                onClick={() => onChange(domains.filter((item) => item !== domain))}
                className="rounded-full px-2 text-slate-500 hover:bg-slate-200"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-amber-700">
          No domains yet: the widget will not work anywhere with this key until you add one.
        </p>
      )}
    </div>
  );
}
