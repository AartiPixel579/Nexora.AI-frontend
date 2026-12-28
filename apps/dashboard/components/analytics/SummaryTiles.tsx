/** The totals for the chosen period in one row of six tiles, as in the mockup (F11, 0038). */
import type { ReactNode } from "react";

import type { AnalyticsSummary } from "@/lib/api";
import { formatDuration, formatNumber, formatRate } from "@/lib/analytics";

const TILES: {
  label: string;
  help: string;
  value: (summary: AnalyticsSummary) => string;
  note?: string;
  warn?: (summary: AnalyticsSummary) => boolean;
}[] = [
  {
    label: "Conversations",
    help: "Chats with at least one message.",
    value: (s) => formatNumber(s.conversations),
  },
  {
    label: "Messages",
    help: "Questions visitors asked the chatbot.",
    value: (s) => formatNumber(s.messages),
  },
  {
    label: "Avg. answer time",
    help: "How long visitors waited for an answer.",
    value: (s) => formatDuration(s.avg_response_time_ms),
  },
  {
    label: "Unanswered",
    help: "The chatbot found nothing in your knowledge to answer from.",
    value: (s) => formatNumber(s.unanswered_questions),
    warn: (s) => s.unanswered_questions > 0,
  },
  {
    label: "Handed to a person",
    help: "Conversations passed to a person on your team.",
    value: (s) => formatNumber(s.escalations),
  },
  {
    label: "Answer rate",
    help: "Questions answered out of all questions asked.",
    value: (s) => formatRate(s.answer_rate),
    note: "answered ÷ asked",
  },
];

export function SummaryTiles({ summary }: { summary: AnalyticsSummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {TILES.map((tile) => (
        <Tile
          key={tile.label}
          label={tile.label}
          help={tile.help}
          warn={tile.warn?.(summary) ?? false}
          note={tile.note}
        >
          {tile.value(summary)}
        </Tile>
      ))}
    </div>
  );
}

function Tile({
  label,
  help,
  warn,
  note,
  children,
}: {
  label: string;
  help: string;
  warn: boolean;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      title={help}
      className="nexora-glass rounded-[14px] px-4 py-3"
    >
      <p className="text-[13px] text-nx-muted dark:text-[#9fc0c8]">{label}</p>
      <p
        className={`mt-1 font-display text-2xl font-semibold ${
          warn ? "text-[#8a4b00] dark:text-amber-300" : "text-nx-ink dark:text-white"
        }`}
      >
        {children}
      </p>
      {note ? <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">{note}</p> : null}
    </div>
  );
}
