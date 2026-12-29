"use client";

/**
 * Adding knowledge in as few steps as possible (Aarti, 2026-12-28):
 *
 * - Upload documents: the computer's file picker opens at once (several files allowed).
 *   A small bar then lists the chosen files, each named from its file name (the name can
 *   be changed in place), with "← Back" (nothing is uploaded) and "Add".
 * - Add website: one line with the address; the name comes from the address and can be
 *   changed later with ⋯ → Edit. "← Back" closes it.
 *
 * Every new source waits for an owner or admin to approve it, as before.
 */
import { useId, useRef, useState, type FormEvent } from "react";

import { ApiError, errorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import { DOCUMENT_TYPES, checkDocumentFile, useAddSource } from "@/lib/knowledge";

import { Button, FormMessage } from "../ui";

const BOX =
  "min-h-10 rounded-[10px] border border-nx-field bg-white px-3 py-2 text-sm dark:border-[#2a4b55] dark:bg-nx-navy";
const BAR = "nexora-glass flex flex-col gap-3 rounded-2xl px-4 py-3";

/** "Price list 2026.pdf" -> "Price list 2026". */
export function nameFromFile(file: File): string {
  return file.name.replace(/\.(pdf|docx)$/i, "").slice(0, 200) || file.name.slice(0, 200);
}

/** "https://www.acme.com/help/" -> "acme.com/help"; null if it is not a web address. */
export function nameFromUrl(address: string): string | null {
  const text = address.trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    if (!url.hostname.includes(".")) return null;
    const host = url.hostname.replace(/^www\./, "");
    const path = url.pathname.replace(/\/+$/, "");
    return `${host}${path}`.slice(0, 200);
  } catch {
    return null;
  }
}

/** The full address the backend wants: https:// is added when it was left out. */
export function fullUrl(address: string): string {
  const text = address.trim();
  return /^https?:\/\//i.test(text) ? text : `https://${text}`;
}

// ---------------------------------------------------------------------
// The hidden file picker, opened by the page's "Upload documents" button
// ---------------------------------------------------------------------
export function useFilePicker(onPicked: (files: File[]) => void) {
  const input = useRef<HTMLInputElement>(null);
  const element = (
    <input
      ref={input}
      type="file"
      multiple
      hidden
      aria-label="Choose documents"
      accept={Object.keys(DOCUMENT_TYPES).join(",")}
      onChange={(event) => {
        const files = Array.from(event.target.files ?? []);
        event.target.value = ""; // the same file can be chosen again later
        if (files.length > 0) onPicked(files);
      }}
    />
  );
  return { open: () => input.current?.click(), element };
}

// ---------------------------------------------------------------------
// The chosen files: rename, Back or Add
// ---------------------------------------------------------------------
type Chosen = { file: File; name: string; problem: string | null };

export function UploadBar({
  files,
  onBack,
  onAdded,
}: {
  files: File[];
  onBack: () => void;
  onAdded: (names: string[]) => void;
}) {
  const [chosen, setChosen] = useState<Chosen[]>(() =>
    files.map((file) => ({ file, name: nameFromFile(file), problem: checkDocumentFile(file) })),
  );
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const add = useAddSource();
  const usable = chosen.filter((item) => !item.problem);
  const ready = usable.length > 0 && usable.every((item) => item.name.trim());

  async function upload() {
    setBusy(true);
    const added: string[] = [];
    const left: Chosen[] = [];
    for (const item of chosen) {
      if (item.problem) continue;
      try {
        const source = await add.mutateAsync({
          type: "file",
          name: item.name.trim(),
          file: item.file,
        });
        added.push(source.name);
        setDone((count) => count + 1);
      } catch (caught) {
        const message =
          caught instanceof ApiError && Object.keys(caught.fields).length > 0
            ? Object.values(caught.fields)[0]
            : errorMessage(caught);
        left.push({ ...item, problem: message });
      }
    }
    setBusy(false);
    setDone(0);
    if (left.length === 0) {
      onAdded(added);
    } else {
      // Keep only the files that failed, with why; the others are added already
      setChosen(left);
      if (added.length > 0) onAdded(added);
    }
  }

  return (
    <section aria-label="Documents to add" className={BAR}>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={onBack} disabled={busy} className="min-h-9! py-1.5!">
          ← Back
        </Button>
        <span className="text-sm text-nx-muted dark:text-[#9fc0c8]">
          {busy
            ? `Uploading ${done + 1} of ${usable.length}…`
            : `${usable.length} ${usable.length === 1 ? "document" : "documents"} to add. Each name is how it shows in the list; change it if you like.`}
        </span>
        <span className="grow" />
        <Button onClick={() => void upload()} disabled={busy || !ready}>
          {busy
            ? "Uploading…"
            : usable.length <= 1
              ? "Add document"
              : `Add ${usable.length} documents`}
        </Button>
      </div>
      <ul className="flex flex-col gap-1.5">
        {chosen.map((item, index) => (
          <li key={`${item.file.name}-${index}`} className="flex flex-wrap items-center gap-2">
            <span
              aria-hidden="true"
              className="rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-400/10 dark:text-rose-300"
            >
              {item.file.name.split(".").pop()?.toUpperCase()}
            </span>
            <label className="flex min-w-0 flex-[0_1_26rem] items-center gap-2 text-xs font-semibold text-nx-muted dark:text-[#9fc0c8]">
              Name
              <input
                aria-label={`Name of ${item.file.name}`}
                value={item.name}
                maxLength={200}
                disabled={busy || item.problem !== null}
                onChange={(event) =>
                  setChosen(
                    chosen.map((other, at) =>
                      at === index ? { ...other, name: event.target.value } : other,
                    ),
                  )
                }
                className={`min-w-0 flex-1 font-normal ${BOX} min-h-9! py-1.5!`}
              />
            </label>
            <span className="text-xs text-nx-muted dark:text-[#9fc0c8]">
              {item.file.name} · {formatBytes(item.file.size)}
            </span>
            {item.problem ? (
              <span role="alert" className="text-xs text-red-700 dark:text-rose-300">
                {item.problem}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------
// Add a website: one line
// ---------------------------------------------------------------------
export function WebsiteBar({
  onBack,
  onAdded,
}: {
  onBack: () => void;
  onAdded: (name: string) => void;
}) {
  const id = useId();
  const nameId = useId();
  const [address, setAddress] = useState("");
  // The name in the list: filled in from the address until the person types their own
  const [typedName, setTypedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const add = useAddSource();
  const suggested = nameFromUrl(address);
  const name = (typedName ?? suggested ?? "").trim();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!suggested) {
      setError("Enter a website address like www.yourcompany.com.");
      return;
    }
    if (!name) {
      setError("Give the website a name for the list.");
      return;
    }
    try {
      const added = await add.mutateAsync({ type: "url", name, url: fullUrl(address) });
      onAdded(added.name);
    } catch (caught) {
      setError(
        caught instanceof ApiError && Object.keys(caught.fields).length > 0
          ? Object.values(caught.fields)[0]
          : errorMessage(caught),
      );
    }
  }

  return (
    <form onSubmit={onSubmit} aria-label="Add a website" className={BAR} noValidate>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          onClick={onBack}
          disabled={add.isPending}
          className="min-h-9! py-1.5!"
        >
          ← Back
        </Button>
        <label htmlFor={id} className="sr-only">
          Website address
        </label>
        <input
          id={id}
          autoFocus
          value={address}
          placeholder="https://www.yourcompany.com"
          onChange={(event) => setAddress(event.target.value)}
          className={`min-w-0 flex-1 ${BOX}`}
        />
        <label
          htmlFor={nameId}
          className="text-sm font-semibold text-nx-ink dark:text-white"
          aria-hidden="true"
        >
          Name
        </label>
        <input
          id={nameId}
          aria-label="Name in the list"
          value={typedName ?? suggested ?? ""}
          maxLength={200}
          placeholder="Name in the list"
          onChange={(event) => setTypedName(event.target.value)}
          className={`w-56 ${BOX}`}
        />
        <Button type="submit" disabled={add.isPending || !address.trim() || !name}>
          {add.isPending ? "Adding…" : "Add website"}
        </Button>
      </div>
      <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
        The name is how it shows in the list
        {suggested ? " (filled in from the address; change it if you like)" : ""}. The chatbot reads
        the pages after an owner or admin approves it.
      </p>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
    </form>
  );
}
