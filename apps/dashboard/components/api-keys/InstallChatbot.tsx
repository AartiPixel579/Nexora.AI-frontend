"use client";

/**
 * "Put your chatbot online" (with a new publishable key): the chat link to share or redirect
 * to, and the one-line website code that adds a chat bubble. Shown once, with the key.
 */
import { useState } from "react";

import { chatLink, websiteCode, widgetHost } from "@/lib/install";

import { Button } from "../ui";

export function InstallChatbot({
  publishableKey,
  allowedDomains,
}: {
  publishableKey: string;
  allowedDomains: string[];
}) {
  const link = chatLink(publishableKey);
  const code = websiteCode(publishableKey);
  const host = widgetHost();
  const hostAllowed = allowedDomains.includes(host);

  return (
    <div className="flex flex-col gap-3 rounded-md border border-slate-300 bg-white p-4">
      <h3 className="font-semibold">Put your chatbot online</h3>

      <CopyField
        label="Chat link"
        value={link}
        help="Share it, put it behind a “Chat with us” button, or redirect visitors to it."
      />
      <CopyField
        label="Website code"
        value={code}
        help="Paste this one line into your website (before </body>): a chat bubble appears in the corner."
      />
      <p className="text-sm">
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-700 underline"
        >
          Open the chat page
        </a>{" "}
        to try it.
      </p>

      {hostAllowed ? null : (
        <p role="note" className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">
          The chat page runs on <strong>{host}</strong>. Add <strong>{host}</strong> to this
          key&apos;s allowed domains (Edit, below), otherwise the chat link will not open.
        </p>
      )}
    </div>
  );
}

function CopyField({ label, value, help }: { label: string; value: string; help: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <div className="flex items-center gap-2">
        <code
          aria-label={label}
          className="flex-1 overflow-x-auto rounded border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs whitespace-nowrap select-all"
        >
          {value}
        </code>
        <Button variant="secondary" onClick={() => void copy()} aria-label={`Copy ${label}`}>
          {copied ? "Copied ✓" : "Copy"}
        </Button>
      </div>
      <p className="text-xs text-slate-500">{help}</p>
      {failed ? (
        <p role="alert" className="text-xs text-red-700">
          Copying was blocked by the browser. Select the text and copy it with Ctrl+C.
        </p>
      ) : null}
    </div>
  );
}
