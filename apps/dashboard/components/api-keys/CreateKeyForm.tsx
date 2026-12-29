"use client";

/**
 * New secret key (F03): a name only. Website (pk_) keys are made in "Add to your website",
 * so the Developer keys tab makes secret (sk_) keys only.
 */
import { useState, type FormEvent } from "react";

import type { ApiKeyWithSecret } from "@/lib/api";
import { useCreateApiKey } from "@/lib/api-keys";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";

import { Button, FormMessage, TextField } from "../ui";

type Props = {
  onCreated: (created: ApiKeyWithSecret) => void;
  onCancel: () => void;
};

export function CreateKeyForm({ onCreated, onCancel }: Props) {
  const [name, setName] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const create = useCreateApiKey();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    try {
      onCreated(await create.mutateAsync({ type: "secret", name: name.trim() }));
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      } else {
        setError(errorMessage(caught));
      }
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
        For your own servers, e.g. to add knowledge sources automatically. Never put a secret key in
        a website.
      </p>
      <TextField
        label="Name"
        value={name}
        maxLength={100}
        placeholder="CRM sync"
        error={fieldErrors.name}
        onChange={(event) => setName(event.target.value)}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={create.isPending || !name.trim()}>
          {create.isPending ? "Creating…" : "Create secret key"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={create.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
