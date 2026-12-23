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
    <section className="nexora-glass animate-nexora-fade-up flex flex-col gap-4 rounded-2xl p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-white">Try a chatbot</h2>
        <p className="text-xs text-slate-400">
          Paste a publishable key to preview your branded assistant live.
        </p>
      </div>
      <label htmlFor={keyId} className="text-sm font-medium text-slate-200">
        Publishable key (pk_…)
      </label>
      <input
        id={keyId}
        value={key}
        onChange={(event) => setKey(event.target.value)}
        placeholder="pk_..."
        className="rounded-lg border border-white/15 bg-slate-950/70 px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/25 focus:outline-none"
      />
      <div className="flex flex-wrap gap-3">
        {valid ? (
          <Link
            href={`/c/${encodeURIComponent(key.trim())}`}
            className="inline-flex items-center rounded-full bg-gradient-to-r from-cyan-400 via-sky-500 to-purple-500 px-5 py-2 text-sm font-semibold text-white shadow-[0_0_22px_rgba(34,211,238,0.35),0_0_18px_rgba(168,85,247,0.28)] transition-all hover:brightness-110"
          >
            Open the chat page →
          </Link>
        ) : null}
        <button
          type="button"
          onClick={showBubble}
          disabled={!valid || bubble}
          className="rounded-full border border-white/20 bg-white/8 px-5 py-2 text-sm font-medium text-slate-100 transition-colors hover:border-cyan-400/45 hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {bubble ? "Bubble shown (bottom right)" : "Show the website bubble here"}
        </button>
      </div>
      <p className="text-xs text-slate-400">
        The key&apos;s allowed domains must include this page&apos;s host (e.g. localhost).
      </p>
    </section>
  );
}
