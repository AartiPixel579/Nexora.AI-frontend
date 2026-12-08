"use client";

/** Choose a logo: checked here, uploaded straight to file storage (F02). */
import { useId, useState } from "react";

import { errorMessage } from "@/lib/errors";
import { LOGO_TYPES, checkLogoFile, uploadLogo } from "@/lib/logo";

import { Button } from "../ui";

type Props = {
  /** What the preview shows now (saved logo, or a newly uploaded one) */
  previewUrl: string | null;
  onUploaded: (objectKey: string, previewUrl: string) => void;
  onRemove: () => void;
  disabled?: boolean;
};

export function LogoUpload({ previewUrl, onUploaded, onRemove, disabled }: Props) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const problem = checkLogoFile(file);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const objectKey = await uploadLogo(file);
      onUploaded(objectKey, URL.createObjectURL(file));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        Logo
      </label>
      <div className="flex items-center gap-3">
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={previewUrl}
            alt="Current logo"
            className="h-12 w-12 rounded border border-slate-200 object-contain"
          />
        ) : (
          <div className="flex h-12 w-12 items-center justify-center rounded border border-dashed border-slate-300 text-xs text-slate-400">
            None
          </div>
        )}
        <input
          id={inputId}
          type="file"
          accept={LOGO_TYPES.join(",")}
          disabled={disabled || busy}
          onChange={(event) => {
            void onFile(event.target.files?.[0]);
            event.target.value = ""; // choosing the same file again works too
          }}
          className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm"
        />
        {previewUrl ? (
          <Button type="button" variant="secondary" onClick={onRemove} disabled={disabled || busy}>
            Remove
          </Button>
        ) : null}
      </div>
      <p className="text-xs text-slate-500">PNG, JPEG or SVG, at most 2 MB.</p>
      {busy ? (
        <p role="status" className="text-sm text-slate-600">
          Uploading…
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
