"use client";

/**
 * "Add the chatbot to your website" (with a new publishable key), in plain words for anyone:
 * Way 1, a link for a "Chat with us" button; Way 2, one line of code for a chat bubble.
 * Shown once, with the key (the backend keeps only a fingerprint of it).
 */
import { useState, type ReactNode } from "react";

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
    <div className="flex flex-col gap-5 rounded-md border border-slate-300 bg-white p-4">
      <div>
        <h3 className="font-semibold">Add the chatbot to your website</h3>
        <p className="text-sm text-slate-600">Choose one way, or use both.</p>
      </div>

      <section aria-labelledby="install-way-1" className="flex flex-col gap-2">
        <h4 id="install-way-1" className="text-sm font-semibold">
          Way 1: A “Chat with us” button
        </h4>
        <p className="text-sm text-slate-700">
          Use this link for a button or a menu item on your website or app. When someone clicks it,
          the chat opens on its own page. You can also share the link in an email, on WhatsApp or as
          a QR code.
        </p>
        <CopyField label="Button link" value={link} />
        <p className="text-sm">
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-700 underline"
          >
            Try the chat page
          </a>
        </p>
      </section>

      <section aria-labelledby="install-way-2" className="flex flex-col gap-2">
        <h4 id="install-way-2" className="text-sm font-semibold">
          Way 2: A chat bubble on every page
        </h4>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm text-slate-700">
          <li>
            Copy this code.
            <CopyField label="Chat bubble code" value={code} />
          </li>
          <li>
            Paste it into the <code className="rounded bg-slate-100 px-1">&lt;head&gt;</code> part
            of your website. In WordPress, Wix or Shopify this setting is usually called “Custom
            code” or “Header scripts”.
          </li>
          <li>Publish your website. A chat bubble appears in the bottom-right corner.</li>
        </ol>
      </section>

      <Note>
        <strong>Important:</strong> the chatbot only works on websites you allow. Add your
        website&apos;s address (for example <strong>www.yourcompany.com</strong>) under{" "}
        <strong>Edit → Allowed website domains</strong>.
        {hostAllowed ? null : (
          <>
            {" "}
            For the button link to open, also add <strong>{host}</strong> (where the chat page
            runs).
          </>
        )}
      </Note>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">
      {children}
    </p>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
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
    <div className="mt-1 flex flex-col gap-1">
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
      {failed ? (
        <p role="alert" className="text-xs text-red-700">
          Copying was blocked by the browser. Select the text and copy it with Ctrl+C.
        </p>
      ) : null}
    </div>
  );
}
