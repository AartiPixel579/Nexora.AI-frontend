"use client";

/**
 * Shows a newly created (or rotated) API key ONE time, with a Copy button (F03).
 * The backend keeps only a hash of it: after "Done" nobody can see this key again.
 */
import { useState } from "react";

import type { ApiKeyWithSecret } from "@/lib/api";

import { Button } from "../ui";
import { InstallChatbot } from "./InstallChatbot";

export function SecretOnce({ created, onDone }: { created: ApiKeyWithSecret; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const isSecret = created.api_key.type === "secret";

  async function copy() {
    try {
      await navigator.clipboard.writeText(created.key);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true); // e.g. the browser blocked it: the key can still be selected
    }
  }

  return (
    <section
      aria-label="New API key"
      className="flex flex-col gap-3 rounded-lg border-2 border-amber-400 bg-amber-50 p-5"
    >
      <h2 className="text-lg font-semibold">Copy your new key now</h2>
      <p className="text-sm text-slate-800">
        <strong>This is the only time the full key is shown.</strong> We store only a fingerprint of
        it, so it cannot be shown again. If it is lost, rotate the key to get a new one.
      </p>
      <div className="flex items-center gap-2">
        <code
          aria-label="Full API key"
          className="flex-1 overflow-x-auto rounded border border-slate-300 bg-white px-3 py-2 font-mono text-sm select-all"
        >
          {created.key}
        </code>
        <Button onClick={() => void copy()}>{copied ? "Copied ✓" : "Copy"}</Button>
      </div>
      {copyFailed ? (
        <p role="alert" className="text-sm text-red-700">
          Copying was blocked by the browser. Select the key and copy it with Ctrl+C.
        </p>
      ) : null}
      <p className="text-sm text-slate-700">
        {isSecret
          ? "Secret key: use it only on your own servers (X-API-Key header). Never put it in a website or app."
          : "Publishable key: put it in the chat widget on your website. It only works on the allowed domains."}
      </p>
      {isSecret ? null : (
        <InstallChatbot
          publishableKey={created.key}
          allowedDomains={created.api_key.allowed_domains}
        />
      )}
      <div>
        <Button variant="secondary" onClick={onDone}>
          I have saved it
        </Button>
      </div>
    </section>
  );
}
