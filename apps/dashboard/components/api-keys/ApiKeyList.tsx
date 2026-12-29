"use client";

/**
 * The company's API keys (F03) as the mockup's table: Name, Type, Key, Created · last used,
 * and a ⋯ menu with Edit, Rotate and Revoke (each confirmed; no red button on every row).
 * The full key is never listed.
 */
import { useState } from "react";

import type { ApiKey, ApiKeyWithSecret } from "@/lib/api";
import { useRevokeApiKey, useRotateApiKey, useUpdateApiKey } from "@/lib/api-keys";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import { formatDate, formatShort } from "@/lib/format";

import { ConfirmDialog } from "../ConfirmDialog";
import { MenuItem, RowMenu } from "../RowMenu";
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
    return (
      <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
        No developer keys yet. Website keys are made in &quot;Add to your website&quot;.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <div className="nexora-glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-sm">
          <thead className="bg-nx-page text-xs font-semibold whitespace-nowrap text-nx-muted dark:bg-[#0d222a] dark:text-[#9fc0c8]">
            <tr>
              <th scope="col" className="px-4 py-2.5">
                Name
              </th>
              <th scope="col" className="px-4 py-2.5">
                Type
              </th>
              <th scope="col" className="px-4 py-2.5">
                Key
              </th>
              <th scope="col" className="px-4 py-2.5">
                Created · last used
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-nx-line dark:divide-nx-line-dark">
            {keys.map((key) => (
              <tr
                key={key.id}
                aria-label={key.name}
                className={`align-middle ${key.revoked_at ? "text-nx-muted dark:text-[#9fc0c8]" : ""}`}
              >
                <td className="px-4 py-2.5">
                  <div className="flex flex-col">
                    <span className="font-semibold text-nx-ink dark:text-white">{key.name}</span>
                    {key.revoked_at ? (
                      <span className="text-xs">
                        {key.replaced_by ? "Rotated" : "Revoked"} {formatShort(key.revoked_at)}
                      </span>
                    ) : key.type === "publishable" && key.allowed_domains.length ? (
                      <span className="truncate text-xs text-nx-muted dark:text-[#9fc0c8]">
                        {key.allowed_domains.join(", ")}
                      </span>
                    ) : null}
                  </div>
                  {editing === key.id ? (
                    <EditKeyForm apiKey={key} onDone={() => setEditing(null)} />
                  ) : null}
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                      key.type === "secret"
                        ? "bg-purple-50 text-purple-800 dark:bg-purple-400/10 dark:text-purple-200"
                        : "bg-sky-50 text-sky-800 dark:bg-sky-400/10 dark:text-sky-200"
                    }`}
                  >
                    {key.type === "secret" ? "Secret" : "Website"}
                  </span>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <code className="font-mono text-[13px]">
                    {key.prefix}…{key.last4}
                  </code>
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">
                  <span title={`Created ${formatDate(key.created_at)} by ${key.created_by.name}`}>
                    {formatShort(key.created_at)}
                  </span>
                  <span className="block text-xs text-nx-muted dark:text-[#9fc0c8]">
                    {key.last_used_at ? `Last used ${formatShort(key.last_used_at)}` : "Never used"}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {!key.revoked_at ? (
                    <div className="flex justify-end">
                      <RowMenu name={key.name}>
                        <MenuItem onClick={() => setEditing(editing === key.id ? null : key.id)}>
                          Edit
                        </MenuItem>
                        <MenuItem onClick={() => setConfirm({ action: "rotate", key })}>
                          Rotate
                        </MenuItem>
                        <MenuItem danger onClick={() => setConfirm({ action: "revoke", key })}>
                          Revoke
                        </MenuItem>
                      </RowMenu>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
    <div className="mt-2 flex max-w-md flex-col gap-3 rounded-xl border border-nx-line p-3 dark:border-nx-line-dark">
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
