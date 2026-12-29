"use client";

/**
 * Install > Add to your website, in three steps as in the mockup:
 *   1. Where will the chat appear?  the website key's allowed domains (saved at once)
 *   2. Paste this before </body>    the code, with the full key
 *   3. Check it's working           when the widget last used the key
 *
 * The backend keeps only a fingerprint of a key, so the code (which holds the full key) is
 * shown only right after the website key is made or replaced ("Get the code"). The key is
 * kept in memory only; it is the same public key the website shows to every visitor.
 */
import { useState, type ReactNode } from "react";

import type { ApiKey } from "@/lib/api";
import {
  toHost,
  useApiKeys,
  useCreateApiKey,
  useRotateApiKey,
  useUpdateApiKey,
} from "@/lib/api-keys";
import { ApiError, errorMessage } from "@/lib/errors";
import { formatShort } from "@/lib/format";
import { chatLink, websiteCode } from "@/lib/install";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage } from "../ui";
import { MAX_DOMAINS } from "./DomainsField";

/** Shown in the example code until the real key is made (never a working key). */
export const EXAMPLE_KEY = "pk_live_...";

/** The newest active website (publishable) key, if any. */
export function websiteKey(keys: readonly ApiKey[]): ApiKey | null {
  const active = keys
    .filter((key) => key.type === "publishable" && !key.revoked_at)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return active[0] ?? null;
}

export function WebsiteInstall({ bot }: { bot: string }) {
  const keys = useApiKeys({ page: 1, includeRevoked: false });
  const create = useCreateApiKey();
  const update = useUpdateApiKey();
  const rotate = useRotateApiKey();
  const [fullKey, setFullKey] = useState<{ id: string; key: string } | null>(null);
  const [newDomain, setNewDomain] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  if (keys.isPending) return null;
  if (keys.isError) return <FormMessage kind="error">{errorMessage(keys.error)}</FormMessage>;
  const key = websiteKey(keys.data.items);
  const domains = key?.allowed_domains ?? [];
  // Your own code only with at least one website (an empty list would block every site)
  const shown = fullKey && key && fullKey.id === key.id && domains.length > 0 ? fullKey.key : null;
  const busy = create.isPending || update.isPending || rotate.isPending;

  async function addDomain() {
    const host = toHost(newDomain);
    setProblem(null);
    setError(null);
    if (!host) {
      setProblem("Enter a website like www.yourcompany.com (no path, port or *).");
      return;
    }
    if (domains.includes(host)) {
      setNewDomain("");
      return;
    }
    if (domains.length >= MAX_DOMAINS) {
      setProblem(`At most ${MAX_DOMAINS} websites.`);
      return;
    }
    try {
      if (key) {
        await update.mutateAsync({ id: key.id, allowed_domains: [...domains, host] });
        // First domain on an unused key with no code in memory: rotate once so the live code appears at once
        if (domains.length === 0 && !shown && !key.last_used_at) {
          const rotated = await rotate.mutateAsync(key.id);
          setFullKey({ id: rotated.api_key.id, key: rotated.key });
        }
      } else {
        // The first website: make the website key, and show its code at once
        const created = await create.mutateAsync({
          type: "publishable",
          name: "Website",
          allowed_domains: [host],
        });
        setFullKey({ id: created.api_key.id, key: created.key });
      }
      setNewDomain("");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : errorMessage(caught));
    }
  }

  async function removeDomain(host: string) {
    if (!key) return;
    setError(null);
    try {
      await update.mutateAsync({
        id: key.id,
        allowed_domains: domains.filter((item) => item !== host),
      });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  async function getCode() {
    if (!key) return;
    setConfirmRotate(false);
    setError(null);
    try {
      const rotated = await rotate.mutateAsync(key.id);
      setFullKey({ id: rotated.api_key.id, key: rotated.key });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <Step number={1} title={`Where will ${bot} appear?`}>
        <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
          The chat only works on the websites you list here.
        </p>
        {domains.length > 0 ? (
          <ul aria-label="Websites" className="flex flex-wrap gap-2">
            {domains.map((host) => (
              <li
                key={host}
                className="flex items-center gap-2 rounded-full border border-nx-field py-1 pr-1 pl-3 text-sm dark:border-[#2a4b55]"
              >
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />
                {host}
                <button
                  type="button"
                  aria-label={`Remove ${host}`}
                  disabled={busy}
                  onClick={() => void removeDomain(host)}
                  className="rounded-full px-2 text-nx-muted hover:bg-nx-page dark:hover:bg-white/8"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex max-w-xl gap-2">
          <input
            aria-label="Website address"
            placeholder="www.yourcompany.com"
            value={newDomain}
            disabled={busy}
            onChange={(event) => setNewDomain(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void addDomain();
              }
            }}
            className="min-h-10 flex-1 rounded-[10px] border border-nx-field bg-white px-3 py-2 text-sm dark:border-[#2a4b55] dark:bg-nx-navy"
          />
          <Button
            variant="secondary"
            disabled={busy || !newDomain.trim()}
            onClick={() => void addDomain()}
          >
            Add website
          </Button>
        </div>
        {problem ? <p className="text-sm text-red-700">{problem}</p> : null}
      </Step>

      <Step number={2} title="Paste this before </body> on every page">
        <CodeBlock code={websiteCode(shown ?? EXAMPLE_KEY)} example={!shown} />
        {domains.length === 0 ? (
          <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
            Add at least one website in Step 1 first. Your own code, with your key, appears here
            then.
          </p>
        ) : shown ? (
          <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
            Prefer a button? <CopyLink label="Copy a “Chat with us” link" value={chatLink(shown)} />
            {" · "}This code is shown only now: copy it before you leave this page.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 text-sm text-nx-muted dark:text-[#9fc0c8]">
              This is an example. For safety your own code is shown only right after the website key
              is made; get it again with a new key (the code already on your website then stops
              working).
            </p>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirmRotate(true)}>
              Get the code
            </Button>
          </div>
        )}
      </Step>

      <Step
        number={3}
        title="Check it's working"
        action={
          <Button
            disabled={domains.length === 0 || keys.isFetching}
            onClick={() => {
              setCheckedAt(new Date());
              void keys.refetch();
            }}
          >
            {keys.isFetching ? "Checking…" : "Check installation"}
          </Button>
        }
      >
        <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
          Checks whether the chat has been seen live on your website (the last time your website key
          was used).
        </p>
        {domains.length === 0 ? (
          <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
            Add at least one website in Step 1 first.
          </p>
        ) : key?.last_used_at ? (
          <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            ✓ Found on {domains.join(", ")} · last seen {formatShort(key.last_used_at)}
          </p>
        ) : (
          <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
            {checkedAt ? "Still not seen. " : ""}Not seen yet — paste the script on your website and
            open a page.
          </p>
        )}
      </Step>

      {confirmRotate ? (
        <ConfirmDialog
          title="Get a new website code?"
          confirmLabel="Get the code"
          busy={rotate.isPending}
          onConfirm={() => void getCode()}
          onCancel={() => setConfirmRotate(false)}
        >
          The website key is replaced: the code now on your website stops working until you paste
          the new one.
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

function Step({
  number,
  title,
  action,
  children,
}: {
  number: number;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={`Step ${number}: ${title}`}
      className="nexora-glass flex gap-4 rounded-2xl px-5 py-4"
    >
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-nx-teal text-sm font-semibold text-white dark:bg-nx-cyan dark:text-nx-navy"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-nx-ink dark:text-white">{title}</h2>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}

function useCopy(resetKey?: string) {
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const copied = copiedValue !== null && copiedValue === (resetKey ?? copiedValue);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedValue(value);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  return { copied, failed, copy };
}

function CodeBlock({ code, example = false }: { code: string; example?: boolean }) {
  const { copied, failed, copy } = useCopy(code);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-3 rounded-xl bg-[#0B1D24] px-4 py-3">
        <code
          aria-label={example ? "Example code" : "Website code"}
          className="min-w-0 flex-1 font-mono text-[13px] break-all text-[#bfe9ee] select-all"
        >
          {code}
        </code>
        <button
          type="button"
          disabled={example}
          title={example ? "An example: add a website in Step 1 to get your own code" : undefined}
          onClick={() => void copy(code)}
          className="shrink-0 rounded-lg bg-nx-cyan px-3 py-1.5 text-sm font-semibold text-nx-navy disabled:cursor-not-allowed disabled:opacity-40"
        >
          {copied ? "Copied ✓" : "Copy"}
        </button>
      </div>
      {failed ? (
        <p role="alert" className="text-xs text-red-700">
          Copying was blocked by the browser. Select the code and copy it with Ctrl+C.
        </p>
      ) : null}
    </div>
  );
}

function CopyLink({ label, value }: { label: string; value: string }) {
  const { copied, copy } = useCopy();
  return (
    <button
      type="button"
      onClick={() => void copy(value)}
      className="font-semibold text-nx-teal underline dark:text-nx-cyan"
    >
      {copied ? "Link copied ✓" : label}
    </button>
  );
}
