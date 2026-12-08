"use client";

/** The company's API keys with edit, rotate and revoke (F03). The full key is never listed. */
import { useState } from "react";

import type { ApiKey, ApiKeyWithSecret } from "@/lib/api";
import { useRevokeApiKey, useRotateApiKey, useUpdateApiKey } from "@/lib/api-keys";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import { formatDate } from "@/lib/format";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage, TextField } from "../ui";
import { DomainsField } from "./DomainsField";

const KEY_CONFLICT =
  "This key was already revoked or rotated (perhaps in another tab). The list has been reloaded.";

type Props = {
  keys: ApiKey[];
  onRotated: (created: ApiKeyWithSecret) => void;
};

export function ApiKeyList({ keys, onRotated }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ action: "rotate" | "revoke"; key: ApiKey } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rotate = useRotateApiKey();
  const revoke = useRevokeApiKey();

  async function runConfirmed() {
    if (!confirm) return;
    setError(null);
    try {
      if (confirm.action === "rotate") {
        onRotated(await rotate.mutateAsync(confirm.key.id));
      } else {
        await revoke.mutateAsync(confirm.key.id);
      }
    } catch (caught) {
      setError(errorMessage(caught, { conflict: KEY_CONFLICT }));
    }
    setConfirm(null);
  }

  if (keys.length === 0) {
    return <p className="text-sm text-slate-600">No API keys yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {keys.map((key) => (
          <li
            key={key.id}
            aria-label={key.name}
            className={`flex flex-col gap-2 p-4 ${key.revoked_at ? "bg-slate-50 text-slate-500" : ""}`}
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-medium">{key.name}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  key.type === "secret"
                    ? "bg-purple-100 text-purple-800"
                    : "bg-sky-100 text-sky-800"
                }`}
              >
                {key.type === "secret" ? "Secret" : "Publishable"}
              </span>
              <code className="font-mono text-sm">
                {key.prefix}…{key.last4}
              </code>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  key.revoked_at ? "bg-slate-200 text-slate-700" : "bg-green-100 text-green-800"
                }`}
              >
                {key.revoked_at ? (key.replaced_by ? "Rotated" : "Revoked") : "Active"}
              </span>
              {!key.revoked_at ? (
                <span className="ml-auto flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setEditing(editing === key.id ? null : key.id)}
                  >
                    Edit
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirm({ action: "rotate", key })}>
                    Rotate
                  </Button>
                  <Button variant="danger" onClick={() => setConfirm({ action: "revoke", key })}>
                    Revoke
                  </Button>
                </span>
              ) : null}
            </div>
            <p className="text-xs text-slate-600">
              Created {formatDate(key.created_at)} by {key.created_by.name} · Last used{" "}
              {key.last_used_at ? formatDate(key.last_used_at) : "never"}
              {key.revoked_at ? ` · Revoked ${formatDate(key.revoked_at)}` : ""}
            </p>
            {key.type === "publishable" ? (
              <p className="text-xs text-slate-600">
                Domains: {key.allowed_domains.length ? key.allowed_domains.join(", ") : "none"}
              </p>
            ) : null}
            {editing === key.id ? (
              <EditKeyForm apiKey={key} onDone={() => setEditing(null)} />
            ) : null}
          </li>
        ))}
      </ul>

      {confirm ? (
        <ConfirmDialog
          title={
            confirm.action === "rotate"
              ? `Rotate "${confirm.key.name}"?`
              : `Revoke "${confirm.key.name}"?`
          }
          confirmLabel={confirm.action === "rotate" ? "Rotate key" : "Revoke key"}
          danger
          busy={rotate.isPending || revoke.isPending}
          onConfirm={() => void runConfirmed()}
          onCancel={() => setConfirm(null)}
        >
          {confirm.action === "rotate" ? (
            <p>
              A new key replaces this one, and <strong>this key stops working immediately</strong>.
              Update every place that uses it with the new key, which is shown once.
            </p>
          ) : (
            <p>
              <strong>This key stops working immediately</strong> wherever it is used (your website
              widget or servers). This cannot be undone.
            </p>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

function EditKeyForm({ apiKey, onDone }: { apiKey: ApiKey; onDone: () => void }) {
  const [name, setName] = useState(apiKey.name);
  const [domains, setDomains] = useState(apiKey.allowed_domains);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateApiKey();
  const publishable = apiKey.type === "publishable";

  async function save() {
    setError(null);
    setFieldErrors({});
    try {
      await update.mutateAsync({
        id: apiKey.id,
        name: name.trim(),
        ...(publishable ? { allowed_domains: domains } : {}),
      });
      onDone();
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      } else {
        setError(errorMessage(caught, { conflict: KEY_CONFLICT }));
      }
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-3 rounded-md border border-slate-200 p-4">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <TextField
        label="Name"
        value={name}
        maxLength={100}
        error={fieldErrors.name}
        onChange={(event) => setName(event.target.value)}
      />
      {publishable ? (
        <DomainsField
          domains={domains}
          onChange={setDomains}
          error={fieldErrors.allowed_domains ?? fieldErrors["allowed_domains.0"]}
        />
      ) : null}
      <div className="flex gap-2">
        <Button onClick={() => void save()} disabled={update.isPending || !name.trim()}>
          {update.isPending ? "Saving…" : "Save changes"}
        </Button>
        <Button variant="secondary" onClick={onDone} disabled={update.isPending}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
