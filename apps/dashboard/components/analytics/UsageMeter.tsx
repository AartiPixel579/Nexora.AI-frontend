/** The plan's message limit for this month as a bar, plus the tokens used (F11). */
import type { Usage } from "@/lib/api";
import { daysUntil, formatNumber, planLabel, usageLevel, type UsageLevel } from "@/lib/analytics";
import { formatDate } from "@/lib/format";

const BAR_LOOKS: Record<UsageLevel, string> = {
  unlimited: "bg-nx-teal dark:bg-nx-cyan",
  ok: "bg-nx-teal dark:bg-nx-cyan",
  warning: "bg-amber-500",
  full: "bg-red-600",
};

export function UsageMeter({ usage, now }: { usage: Usage; now: Date }) {
  const messages = usage.metrics.find((metric) => metric.metric === "messages");
  const tokens = usage.metrics.find((metric) => metric.metric === "llm_tokens");
  const resets = `${formatDate(usage.period_end)} (in ${daysUntil(usage.period_end, now)} days)`;

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
        <strong className="text-nx-ink dark:text-white">{planLabel(usage.plan)}</strong> · resets{" "}
        {resets}
      </p>

      {messages ? <MessagesBar used={messages.used} limit={messages.limit} /> : null}

      {tokens ? (
        <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
          AI tokens this month: {formatNumber(tokens.used)}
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
        <div
          role="progressbar"
          aria-label="Messages used this month"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
          className="h-2.5 w-full max-w-xl overflow-hidden rounded-full bg-[#e6eef1] dark:bg-nx-line-dark"
        >
          <div
            className={`h-2.5 rounded-full ${BAR_LOOKS[level]}`}
            style={{ width: `${Math.min(used / limit, 1) * 100}%` }}
          />
        </div>
        <span className="text-sm whitespace-nowrap text-nx-ink dark:text-white">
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
