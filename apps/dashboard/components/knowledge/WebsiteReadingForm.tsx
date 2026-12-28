"use client";

/**
 * Knowledge > Settings > Website reading (decision 0025; moved out of Branding by 0011):
 * how deep and how many pages the chatbot reads of a website source. Only the owner changes
 * them (the backend refuses others with 403); everyone else sees the values. A change applies to the next reading
 * ("Read website again" on the Knowledge page).
 */
import { useState, type FormEvent } from "react";

import type { TenantSettings } from "@/lib/api";
import { ApiError, errorMessage } from "@/lib/errors";
import { useUpdateSettings } from "@/lib/settings";

import { Button, FormMessage, TextField } from "../ui";

/** The platform's limits (core.yaml CrawlSettings) */
export const DEPTH = { min: 2, max: 10 } as const;
export const PAGES = { min: 1, max: 1000 } as const;

type Props = {
  settings: TenantSettings;
  canEdit: boolean;
  onSaved?: (saved: TenantSettings) => void;
  onReload?: () => void;
};

/** "" or a whole number inside the range -> the number, otherwise null. */
export function wholeNumberIn(value: string, range: { min: number; max: number }) {
  if (!/^\d+$/.test(value.trim())) return null;
  const number = Number(value.trim());
  return number >= range.min && number <= range.max ? number : null;
}

export function WebsiteReadingForm({ settings, canEdit, onSaved, onReload }: Props) {
  const [depth, setDepth] = useState(String(settings.crawl.max_depth));
  const [pages, setPages] = useState(String(settings.crawl.max_pages));
  const [error, setError] = useState<{ message: string; conflict: boolean } | null>(null);
  const update = useUpdateSettings();

  const depthValue = wholeNumberIn(depth, DEPTH);
  const pagesValue = wholeNumberIn(pages, PAGES);
  const changed =
    depthValue !== settings.crawl.max_depth || pagesValue !== settings.crawl.max_pages;
  const valid = depthValue !== null && pagesValue !== null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!valid || !changed) return;
    try {
      const saved = await update.mutateAsync({
        expected_version: settings.version,
        crawl: { max_depth: depthValue, max_pages: pagesValue },
      });
      onSaved?.(saved);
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
      aria-label="Website reading"
      className="flex flex-col gap-4"
      noValidate
    >
      <div>
        <h2 className="text-lg font-semibold">Website reading</h2>
        <p className="text-sm text-slate-600">
          How much of a website your chatbot reads: web pages and the PDF and Word files on them.
          Changes apply the next time a website is read (&quot;Read website again&quot;).
        </p>
        {!canEdit ? (
          <p className="mt-1 text-sm text-slate-600">Only the owner can change these.</p>
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Depth (link clicks from the website's address)"
          type="number"
          inputMode="numeric"
          min={DEPTH.min}
          max={DEPTH.max}
          value={depth}
          disabled={disabled}
          onChange={(event) => setDepth(event.target.value)}
          error={
            depthValue === null
              ? `Enter a whole number from ${DEPTH.min} to ${DEPTH.max}.`
              : undefined
          }
          hint={`${DEPTH.min} to ${DEPTH.max}. 2 = the start page, its links and their links.`}
        />
        <TextField
          label="Pages and files per reading"
          type="number"
          inputMode="numeric"
          min={PAGES.min}
          max={PAGES.max}
          value={pages}
          disabled={disabled}
          onChange={(event) => setPages(event.target.value)}
          error={
            pagesValue === null
              ? `Enter a whole number from ${PAGES.min} to ${PAGES.max}.`
              : undefined
          }
          hint={`${PAGES.min} to ${PAGES.max}. Each PDF or Word file counts as one page.`}
        />
      </div>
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
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={disabled || !valid || !changed}>
            {update.isPending ? "Saving…" : "Save website reading"}
          </Button>
          {changed ? (
            <Button
              variant="secondary"
              disabled={update.isPending}
              onClick={() => {
                setDepth(String(settings.crawl.max_depth));
                setPages(String(settings.crawl.max_pages));
                setError(null);
              }}
            >
              Discard changes
            </Button>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
