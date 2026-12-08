"use client";

/** Create an API key (F03): type, name and (publishable only) allowed domains. */
import { useState, type FormEvent } from "react";

import type { ApiKeyType, ApiKeyWithSecret } from "@/lib/api";
import { useCreateApiKey } from "@/lib/api-keys";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";

import { Button, FormMessage, TextField } from "../ui";
import { DomainsField } from "./DomainsField";

const TYPES: { value: ApiKeyType; label: string; help: string }[] = [
  {
    value: "publishable",
    label: "Publishable key (pk_)",
    help: "For the chat widget on your website. Only works on the domains you allow.",
  },
  {
    value: "secret",
    label: "Secret key (sk_)",
    help: "For your own servers, e.g. to add knowledge sources automatically. Never put it in a website.",
  },
];

type Props = {
  onCreated: (created: ApiKeyWithSecret) => void;
  onCancel: () => void;
};

export function CreateKeyForm({ onCreated, onCancel }: Props) {
  const [type, setType] = useState<ApiKeyType>("publishable");
  const [name, setName] = useState("");
  const [domains, setDomains] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const create = useCreateApiKey();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    try {
      const created = await create.mutateAsync({
        type,
        name: name.trim(),
        ...(type === "publishable" ? { allowed_domains: domains } : {}),
      });
      onCreated(created);
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      } else {
        setError(errorMessage(caught));
      }
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Type</legend>
        {TYPES.map((option) => (
          <label key={option.value} className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name="key-type"
              value={option.value}
              checked={type === option.value}
              onChange={() => setType(option.value)}
              className="mt-1"
            />
            <span>
              <span className="font-medium">{option.label}</span>
              <span className="block text-slate-600">{option.help}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <TextField
        label="Name"
        value={name}
        maxLength={100}
        placeholder={type === "publishable" ? "Website widget" : "CRM sync"}
        error={fieldErrors.name}
        onChange={(event) => setName(event.target.value)}
      />
      {type === "publishable" ? (
        <DomainsField
          domains={domains}
          onChange={setDomains}
          error={fieldErrors.allowed_domains ?? fieldErrors["allowed_domains.0"]}
        />
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending || !name.trim()}>
          {create.isPending ? "Creating…" : "Create key"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={create.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
