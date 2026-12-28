"use client";

/**
 * Add a knowledge source (F03): a website (name + URL) or a document (PDF / DOCX, uploaded
 * straight to file storage). New sources wait for review before the chatbot learns them.
 */
import { useId, useState, type FormEvent } from "react";

import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import { DOCUMENT_TYPES, checkDocumentFile, useAddSource } from "@/lib/knowledge";

import { Button, FormMessage, TextField } from "../ui";

type Tab = "url" | "file";

export function AddSourceForm({
  onAdded,
  initialTab = "url",
}: {
  onAdded: (name: string) => void;
  /** "Add website" or "Upload documents" in the page header (decision 0015) */
  initialTab?: Tab;
}) {
  const fileId = useId();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const add = useAddSource();

  function chooseFile(chosen: File | undefined) {
    setError(null);
    if (!chosen) return;
    const problem = checkDocumentFile(chosen);
    if (problem) {
      setFile(null);
      setError(problem);
      return;
    }
    setFile(chosen);
    if (!name.trim()) setName(chosen.name.replace(/\.(pdf|docx)$/i, ""));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    try {
      const added =
        tab === "url"
          ? await add.mutateAsync({ type: "url", name: name.trim(), url: url.trim() })
          : await add.mutateAsync({ type: "file", name: name.trim(), file: file as File });
      setName("");
      setUrl("");
      setFile(null);
      onAdded(added.name);
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
        // e.g. the file is too large: the backend reports it on the upload fields
        const other = Object.entries(caught.fields).find(
          ([field]) => !["name", "url"].includes(field),
        );
        if (other) setError(other[1]);
      } else {
        setError(errorMessage(caught));
      }
    }
  }

  const ready = name.trim() !== "" && (tab === "url" ? url.trim() !== "" : file !== null);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <div role="tablist" aria-label="Kind of source" className="flex gap-2">
        {(
          [
            ["url", "Website"],
            ["file", "Document"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              setTab(value);
              setError(null);
              setFieldErrors({});
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === value ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      {tab === "url" ? (
        <TextField
          label="Website address"
          type="url"
          placeholder="https://www.acme.com/help"
          value={url}
          error={fieldErrors.url}
          onChange={(event) => setUrl(event.target.value)}
        />
      ) : (
        <div className="flex flex-col gap-1">
          <label htmlFor={fileId} className="text-sm font-medium text-slate-700">
            Document
          </label>
          <input
            id={fileId}
            type="file"
            accept={Object.keys(DOCUMENT_TYPES).join(",")}
            onChange={(event) => chooseFile(event.target.files?.[0])}
            className="text-sm"
          />
          <p className="text-xs text-slate-500">PDF or Word (DOCX).</p>
        </div>
      )}

      <TextField
        label="Name"
        hint="How it is shown in this list."
        maxLength={200}
        value={name}
        error={fieldErrors.name}
        onChange={(event) => setName(event.target.value)}
      />

      <div>
        <Button type="submit" disabled={add.isPending || !ready}>
          {add.isPending ? (tab === "file" ? "Uploading…" : "Adding…") : "Add source"}
        </Button>
      </div>
    </form>
  );
}
