"use client";

/**
 * Live preview of the chat widget with the company's branding (F02).
 * Updates while the client types or picks colours, before anything is saved. Like the widget
 * (decision 0014): the suggested questions as chips (0036) and an Open / Closed switch to
 * see the button alone.
 */
import { useState } from "react";

import type { TenantSettings } from "@/lib/api";

export type PreviewBranding = Pick<
  TenantSettings,
  "display_name" | "chatbot_name" | "welcome_message" | "tagline" | "colors"
> & {
  logoUrl: string | null;
  suggested_questions?: string[];
};

export function ChatPreview({
  branding,
  toggle = false,
  compact = false,
}: {
  branding: PreviewBranding;
  /** Show the Open / Closed switch (Branding page) */
  toggle?: boolean;
  /** Home page (mockup): only the header, greeting and suggested questions, full width */
  compact?: boolean;
}) {
  const { colors } = branding;
  const [open, setOpen] = useState(true);
  const questions = branding.suggested_questions ?? [];
  return (
    <figure
      aria-label="Widget preview"
      className="nexora-preserve-light flex flex-col items-end gap-3"
    >
      {toggle ? (
        <div
          role="group"
          aria-label="Preview"
          className="flex self-stretch rounded-[10px] border border-slate-200 bg-white p-1 text-xs font-semibold"
        >
          {[
            ["Open", true],
            ["Closed", false],
          ].map(([label, value]) => (
            <button
              key={String(label)}
              type="button"
              aria-pressed={open === value}
              onClick={() => setOpen(value as boolean)}
              className={`flex-1 rounded-md px-3 py-1.5 ${
                open === value ? "bg-[#0e7c86] text-white" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {open ? (
        <div
          className={`${compact ? "w-full" : "w-72"} overflow-hidden rounded-xl border border-slate-200 shadow-lg`}
          style={{ backgroundColor: colors.background, color: colors.text }}
        >
          <div
            className="flex items-center gap-3 px-4 py-3"
            style={{ backgroundColor: colors.primary, color: "#FFFFFF" }}
          >
            {branding.logoUrl ? (
              // A short-lived link from file storage, so the plain img tag is right here
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={branding.logoUrl}
                alt={`${branding.display_name} logo`}
                className="h-8 w-8 rounded bg-white object-contain"
              />
            ) : (
              // No picture chosen: the Nexora.ai mascot (backend 0039)
              <span
                role="img"
                aria-label="Nexora.ai mascot"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15"
              >
                <RobotHead size={26} />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold">{branding.chatbot_name || "Assistant"}</p>
              {branding.tagline ? (
                <p className="truncate text-xs opacity-90">{branding.tagline}</p>
              ) : null}
            </div>
          </div>
          <div className={`flex flex-col gap-2 p-4 text-sm ${compact ? "" : "min-h-32"}`}>
            {branding.welcome_message ? (
              <p
                className="max-w-[85%] rounded-lg rounded-tl-none px-3 py-2"
                style={{ backgroundColor: colors.secondary, color: colors.text }}
              >
                {branding.welcome_message}
              </p>
            ) : null}
            {questions.length > 0 ? (
              <ul
                aria-label="Suggested questions in the preview"
                className="flex flex-wrap gap-1.5"
              >
                {questions.map((question, index) => (
                  <li
                    key={`${question}-${index}`}
                    className="rounded-full border bg-white px-2.5 py-1 text-xs"
                    style={{ borderColor: colors.primary, color: colors.primary }}
                  >
                    {question}
                  </li>
                ))}
              </ul>
            ) : null}
            {compact ? null : (
              <p
                className="max-w-[85%] self-end rounded-lg rounded-tr-none px-3 py-2"
                style={{ backgroundColor: colors.primary, color: "#FFFFFF" }}
              >
                Hi! I have a question.
              </p>
            )}
          </div>
          {compact ? null : (
            <div className="border-t border-slate-200 px-4 py-3 text-xs opacity-60">
              Type your message…
            </div>
          )}
        </div>
      ) : null}
      <div
        hidden={compact}
        aria-hidden="true"
        className="flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-white shadow-lg"
        style={{
          backgroundColor: colors.primary,
          backgroundImage: "linear-gradient(145deg, rgba(255,255,255,0.22), rgba(0,0,0,0.14))",
        }}
      >
        <RobotHead />
      </div>
      <figcaption className="sr-only">
        How the chat widget will look on {branding.display_name}&apos;s website
      </figcaption>
    </figure>
  );
}

/** The website chat button's robot (the same drawing as in widget.js). */
function RobotHead({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <line x1="32" y1="6" x2="32" y2="14" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="6" r="4" fill="#FBBF24" />
      <rect x="5" y="27" width="7" height="16" rx="3.5" fill="#F97316" />
      <rect x="52" y="27" width="7" height="16" rx="3.5" fill="#F97316" />
      <rect x="9" y="13" width="46" height="40" rx="17" fill="#FFFFFF" />
      <rect x="9" y="41" width="46" height="12" rx="6" fill="#E2E8F0" opacity="0.7" />
      <rect
        x="15"
        y="20"
        width="34"
        height="23"
        rx="11"
        fill="#0B1120"
        stroke="#F97316"
        strokeWidth="1.5"
      />
      <circle cx="25" cy="31.5" r="4.5" fill="#F97316" stroke="#FDE68A" strokeWidth="1" />
      <circle cx="39" cy="31.5" r="4.5" fill="#F97316" stroke="#FDE68A" strokeWidth="1" />
      <circle cx="23.8" cy="30.2" r="1.4" fill="#FFFBEB" />
      <circle cx="37.8" cy="30.2" r="1.4" fill="#FFFBEB" />
    </svg>
  );
}
