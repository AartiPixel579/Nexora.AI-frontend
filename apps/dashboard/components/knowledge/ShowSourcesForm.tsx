"use client";

/**
 * Knowledge > Settings > Sources in the chat (decision 0032; moved out of Branding by 0011):
 * whether visitors see, under each answer in the chat widget, where it came from (title,
 * page, and a link for website pages and files). Off by default. Only the owner changes it (the backend refuses others with 403);
 * everyone else sees the choice. The dashboard's conversation history and secret API keys
 * always get the sources, whatever is chosen here.
 */
import { useState, type FormEvent } from "react";

import type { TenantSettings } from "@/lib/api";
import { ApiError, errorMessage } from "@/lib/errors";
import { useUpdateSettings } from "@/lib/settings";

import { Button, FormMessage } from "../ui";

type Props = {
  settings: TenantSettings;
  canEdit: boolean;
  onSaved?: (saved: TenantSettings) => void;
  onReload?: () => void;
};

export function ShowSourcesForm({ settings, canEdit, onSaved, onReload }: Props) {
  const saved = settings.show_sources === true;
  const [show, setShow] = useState(saved);
  const [error, setError] = useState<{ message: string; conflict: boolean } | null>(null);
  const update = useUpdateSettings();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (show === saved) return;
    try {
      const result = await update.mutateAsync({
        expected_version: settings.version,
        show_sources: show,
      });
      onSaved?.(result);
    } catch (caught) {
      setError({
        message: errorMessage(caught),
        conflict: caught instanceof ApiError && caught.code === "conflict",
      });
    }
  }

  const disabled = !canEdit || update.isPending;

  return (
    <form
      onSubmit={onSubmit}
      aria-label="Sources in the chat"
      className="flex flex-col gap-4"
      noValidate
    >
      <div>
        <h2 className="text-lg font-semibold">Sources in the chat</h2>
        <p className="text-sm text-slate-600">
          Show visitors where each answer comes from: the page or document, and a link for website
          pages and files. Uploaded documents are named without a link. Your team always sees the
          sources in Conversations.
        </p>
        {!canEdit ? (
          <p className="mt-1 text-sm text-slate-600">Only the owner can change this.</p>
        ) : null}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={show}
          disabled={disabled}
          onChange={(event) => setShow(event.target.checked)}
        />
        Show sources under answers
      </label>
      {error ? (
        <FormMessage kind="error">
          {error.message}{" "}
          {error.conflict && onReload ? (
            <button type="button" className="underline" onClick={onReload}>
              Load the latest version
            </button>
          ) : null}
        </FormMessage>
      ) : null}
      {canEdit ? (
        <div>
          <Button type="submit" disabled={disabled || show === saved}>
            {update.isPending ? "Saving…" : "Save sources setting"}
          </Button>
        </div>
      ) : null}
    </form>
  );
}
