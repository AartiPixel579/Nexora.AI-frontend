/** The plan's message limit for this month as a bar, plus the tokens used (F11). */
import type { Usage } from "@/lib/api";
import { daysUntil, formatNumber, planLabel, usageLevel, type UsageLevel } from "@/lib/analytics";
import { formatDate } from "@/lib/format";

const BAR_LOOKS: Record<UsageLevel, string> = {
  unlimited: "accent-indigo-600",
  ok: "accent-indigo-600",
  warning: "accent-amber-500",
  full: "accent-red-600",
};

export function UsageMeter({ usage, now }: { usage: Usage; now: Date }) {
  const messages = usage.metrics.find((metric) => metric.metric === "messages");
  const tokens = usage.metrics.find((metric) => metric.metric === "llm_tokens");
  const resets = `${formatDate(usage.period_end)} (in ${daysUntil(usage.period_end, now)} days)`;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-600">
        Plan: <strong className="text-slate-900">{planLabel(usage.plan)}</strong> · Resets {resets}
      </p>

      {messages ? <MessagesBar used={messages.used} limit={messages.limit} /> : null}

      {tokens ? (
        <p className="text-sm text-slate-700">
          AI tokens used this month: <strong>{formatNumber(tokens.used)}</strong>
        </p>
      ) : null}
    </div>
  );
}

function MessagesBar({ used, limit }: { used: number; limit: number | null }) {
  const level = usageLevel({ used, limit });

  if (limit === null) {
    return (
      <p className="text-sm text-slate-700">
        <strong>{formatNumber(used)}</strong> messages this month · Unlimited on this plan
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3">
        <progress
          aria-label="Messages used this month"
          value={Math.min(used, limit)}
          max={limit}
          className={`h-3 w-64 overflow-hidden rounded-full ${BAR_LOOKS[level]}`}
        />
        <span className="text-sm text-slate-700">
          <strong>{formatNumber(used)}</strong> of {formatNumber(limit)} messages
        </span>
      </div>
      {level === "full" ? (
        <p role="alert" className="text-sm text-red-700">
          The limit is reached: the chatbot does not answer new messages until the month resets.
        </p>
      ) : level === "warning" ? (
        <p className="text-sm text-amber-800">Over 80% of this month&apos;s messages are used.</p>
      ) : null}
    </div>
  );
}
