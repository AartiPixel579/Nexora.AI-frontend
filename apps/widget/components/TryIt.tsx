"use client";

/**
 * Try a company's chatbot here (test page): paste a publishable key, then open the hosted
 * chat page or show the website bubble on this page, exactly as a client website would.
 */
import Link from "next/link";
import { useId, useState } from "react";

export function TryIt() {
  const keyId = useId();
  const [key, setKey] = useState("");
  const [bubble, setBubble] = useState(false);
  const valid = /^pk_\S+$/.test(key.trim());

  function showBubble() {
    if (bubble || !valid) return;
    const script = document.createElement("script");
    script.src = "/widget.js";
    script.async = true;
    script.dataset.key = key.trim();
    document.body.appendChild(script);
    setBubble(true);
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Try a chatbot</h2>
      <label htmlFor={keyId} className="text-sm font-medium text-slate-700">
        Publishable key (pk_…)
      </label>
      <input
        id={keyId}
        value={key}
        onChange={(event) => setKey(event.target.value)}
        placeholder="pk_..."
        className="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
      />
      <div className="flex flex-wrap gap-2">
        {valid ? (
          <Link
            href={`/c/${encodeURIComponent(key.trim())}`}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
          >
            Open the chat page
          </Link>
        ) : null}
        <button
          type="button"
          onClick={showBubble}
          disabled={!valid || bubble}
          className="rounded-md border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
        >
          {bubble ? "Bubble shown (bottom right)" : "Show the website bubble here"}
        </button>
      </div>
      <p className="text-xs text-slate-500">
        The key&apos;s allowed domains must include this page&apos;s host (e.g. localhost).
      </p>
    </section>
  );
}
