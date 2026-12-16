/** The totals for the chosen period, one tile each, exactly as the API sends them (F11). */
import type { AnalyticsSummary } from "@/lib/api";
import { formatDuration, formatNumber } from "@/lib/analytics";

const TILES: { label: string; help: string; value: (summary: AnalyticsSummary) => string }[] = [
  {
    label: "Messages",
    help: "Questions visitors asked the chatbot.",
    value: (s) => formatNumber(s.messages),
  },
  {
    label: "Conversations",
    help: "Chats with at least one message.",
    value: (s) => formatNumber(s.conversations),
  },
  {
    label: "AI tokens",
    help: "Text the AI model read and wrote (what the AI costs depend on).",
    value: (s) => formatNumber(s.llm_tokens),
  },
  {
    label: "Average answer time",
    help: "How long visitors waited for an answer.",
    value: (s) => formatDuration(s.avg_response_time_ms),
  },
  {
    label: "Unanswered questions",
    help: "The chatbot found nothing in your knowledge to answer from.",
    value: (s) => formatNumber(s.unanswered_questions),
  },
  {
    label: "Handed to a person",
    help: "Conversations passed to a human agent.",
    value: (s) => formatNumber(s.escalations),
  },
];

export function SummaryTiles({ summary }: { summary: AnalyticsSummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      {TILES.map((tile) => (
        <div
          key={tile.label}
          role="group"
          aria-label={tile.label}
          title={tile.help}
          className="rounded-lg border border-slate-200 bg-white p-4"
        >
          <p className="text-sm text-slate-600">{tile.label}</p>
          <p className="text-2xl font-semibold text-slate-900">{tile.value(summary)}</p>
        </div>
      ))}
    </div>
  );
}
