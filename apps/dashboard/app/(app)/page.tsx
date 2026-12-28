"use client";

/**
 * Dashboard home (F02), as in the manager's mockup (decision 0010): greeting, setup progress,
 * status cards, the questions the chatbot could not answer, and the live preview. Only real
 * data and only what the role may open; nothing here is sample data.
 */
import Link from "next/link";
import type { ReactNode } from "react";

import { ChatPreview } from "@/components/branding/ChatPreview";
import { FormMessage, PageHeader } from "@/components/ui";
import { periodRange, useSummary, useUnansweredQuestions } from "@/lib/analytics";
import { useApiKeys } from "@/lib/api-keys";
import { useAuth } from "@/lib/auth";
import { useCandidateCount } from "@/lib/candidates";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useSourceCount } from "@/lib/knowledge";
import { usePermissions } from "@/lib/roles";
import { useTenantSettings } from "@/lib/settings";

const LINK = "font-semibold text-nx-teal hover:text-nx-teal-dark dark:text-nx-cyan";
const THIS_MONTH = () => periodRange("this_month", new Date());

function greeting(now: Date): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomePage() {
  const { user } = useAuth();
  const settings = useTenantSettings();
  const can = usePermissions();
  const firstName = user?.name.trim().split(/\s+/)[0] ?? "";
  const bot = settings.data?.chatbot_name;
  const languages = settings.data?.languages.length ?? 0;

  return (
    <>
      <PageHeader
        title={`${greeting(new Date())}${firstName ? `, ${firstName}` : ""}`}
        description={
          bot
            ? `${bot} answers your visitors in ${languages} ${languages === 1 ? "language" : "languages"}.`
            : "Set up and run your company's AI chatbot."
        }
        actions={
          <>
            {can("editSources") ? (
              <Link
                href="/knowledge"
                className="inline-flex h-11 items-center rounded-[10px] border border-nx-field bg-white px-[18px] text-sm font-semibold text-nx-ink hover:bg-nx-page dark:border-[#2a4b55] dark:bg-transparent dark:text-[#e6f0f3]"
              >
                Add knowledge
              </Link>
            ) : null}
            {can("manageApiKeys") ? (
              <Link
                href="/settings/api-keys"
                className="inline-flex h-11 items-center rounded-[10px] bg-nx-teal px-[18px] text-sm font-semibold text-white hover:bg-nx-teal-dark dark:bg-nx-cyan dark:text-nx-navy"
              >
                Install on your website
              </Link>
            ) : null}
          </>
        }
      />

      {settings.isError ? (
        <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>
      ) : null}

      <Setup />
      <StatusCards />

      <div className="flex flex-wrap gap-4">
        <Unanswered bot={bot} />
        {can("viewBranding") && settings.data ? (
          <section
            aria-labelledby="preview-title"
            className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 rounded-2xl bg-nx-navy px-6 py-[22px] text-[#cfe3e8] dark:border dark:border-nx-line-dark"
          >
            <div className="flex items-baseline justify-between">
              <h2 id="preview-title" className="text-lg font-semibold text-white">
                Live preview
              </h2>
              <Link
                href="/settings/branding"
                className="text-[13px] text-[#7fe6ec] hover:underline"
              >
                {can("editSettings") ? "Edit branding" : "View branding"}
              </Link>
            </div>
            <ChatPreview branding={{ ...settings.data, logoUrl: settings.data.logo_url }} />
          </section>
        ) : null}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------
// Setup: the steps this role can do, ticked from real data
// ---------------------------------------------------------------------
type Step = { title: string; detail: string; href: string; done: boolean | undefined };

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function Setup() {
  const can = usePermissions();
  const settings = useTenantSettings();
  const ready = useSourceCount("ready", can("viewSources"));
  const keys = useApiKeys({ page: 1, includeRevoked: false }, can("manageApiKeys"));
  const summary = useSummary(THIS_MONTH(), can("viewAnalytics"));

  const steps: Step[] = [];
  if (can("viewBranding")) {
    const branded = settings.data ? settings.data.version > 1 : undefined;
    steps.push({
      title: "Brand it",
      detail: branded ? "Name, colours and logo saved" : "Name, colours, logo, greeting",
      href: "/settings/branding",
      done: branded,
    });
  }
  if (can("viewSources")) {
    const count = ready.data;
    steps.push({
      title: "Add knowledge",
      detail:
        count === undefined
          ? "Websites and documents"
          : `${plural(count, "source", "sources")} ready`,
      href: "/knowledge",
      done: count === undefined ? undefined : count > 0,
    });
  }
  if (can("manageApiKeys")) {
    const total = keys.data?.total;
    steps.push({
      title: "Install",
      detail: total
        ? `${plural(total, "active key", "active keys")}`
        : "Put the chat on your website",
      href: "/settings/api-keys",
      done: total === undefined ? undefined : total > 0,
    });
  }
  if (can("viewAnalytics")) {
    const asked = summary.data?.conversations;
    steps.push({
      title: "Test it",
      detail: asked
        ? `${plural(asked, "conversation", "conversations")} this month`
        : "Ask a few real questions",
      href: "/analytics",
      done: asked === undefined ? undefined : asked > 0,
    });
  }
  if (steps.length < 2) return null;

  const done = steps.filter((step) => step.done).length;
  return (
    <section aria-labelledby="setup-title" className="nexora-glass rounded-2xl px-6 py-[22px]">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="setup-title" className="text-lg font-semibold">
          Setup
        </h2>
        <span className="text-[13px] text-nx-muted dark:text-[#9fc0c8]">
          {done} of {steps.length} done
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
        className="mt-3 mb-[18px] h-1.5 rounded-full bg-[#e6eef1] dark:bg-nx-line-dark"
      >
        <div
          className="h-1.5 rounded-full bg-nx-teal dark:bg-nx-cyan"
          style={{ width: `${(done / steps.length) * 100}%` }}
        />
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => (
          <li key={step.title}>
            <Link
              href={step.href}
              className={`flex h-full flex-col gap-1.5 rounded-xl p-3.5 ${
                step.done === false
                  ? "border-[1.5px] border-nx-teal bg-nx-tint dark:border-nx-cyan dark:bg-nx-cyan/8"
                  : "border border-nx-line dark:border-nx-line-dark"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <StepMark done={step.done === true} />
                {step.title} <span className="sr-only">{step.done ? "(done)" : "(to do)"}</span>
              </span>
              <span className="text-[13px] text-nx-muted dark:text-[#9fc0c8]">{step.detail}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StepMark({ done }: { done: boolean }) {
  return done ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0">
      <circle cx="12" cy="12" r="10" className="fill-nx-teal dark:fill-nx-cyan" />
      <path
        d="M7 12l3 3 7-7"
        fill="none"
        strokeWidth="2.2"
        className="stroke-white dark:stroke-nx-navy"
      />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0">
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="none"
        strokeWidth="2"
        className="stroke-nx-teal dark:stroke-nx-cyan"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------
// Status cards
// ---------------------------------------------------------------------
function StatusCard({
  label,
  value,
  children,
}: {
  label: string;
  value: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="nexora-glass min-w-0 flex-[1_1_200px] rounded-[14px] p-[18px]">
      <div className="text-[13px] text-nx-muted dark:text-[#9fc0c8]">{label}</div>
      <div className="mt-2 font-display text-2xl font-semibold">{value}</div>
      {children ? <div className="mt-1 text-[13px]">{children}</div> : null}
    </div>
  );
}

function StatusCards() {
  const can = usePermissions();
  const sources = can("viewSources");
  const analytics = can("viewAnalytics");
  const reviews = can("reviewCandidates");
  const ready = useSourceCount("ready", sources);
  const failed = useSourceCount("failed", sources);
  const pending = useSourceCount("pending", sources);
  const summary = useSummary(THIS_MONTH(), analytics);
  const candidates = useCandidateCount("pending", reviews);
  if (!sources && !analytics && !reviews) return null;
  const unanswered = summary.data?.unanswered_questions;

  return (
    <section aria-label="Status" className="flex flex-wrap gap-4">
      {sources ? (
        <StatusCard label="Knowledge" value={`${ready.data ?? "…"} ready`}>
          {failed.data ? (
            <Link
              href="/knowledge?status=failed"
              className="font-semibold text-[#b3261e] hover:underline dark:text-rose-300"
            >
              {failed.data} failed: see why
            </Link>
          ) : pending.data ? (
            <Link href="/knowledge?status=pending" className={LINK}>
              {pending.data} waiting for review
            </Link>
          ) : (
            <Link href="/knowledge" className={LINK}>
              Manage sources
            </Link>
          )}
        </StatusCard>
      ) : null}
      {analytics ? (
        <>
          <StatusCard label="Conversations this month" value={summary.data?.conversations ?? "…"}>
            <Link href="/analytics" className={LINK}>
              Open analytics
            </Link>
          </StatusCard>
          <StatusCard
            label="Unanswered this month"
            value={
              <span className={unanswered ? "text-[#8a4b00] dark:text-amber-300" : ""}>
                {unanswered ?? "…"}
              </span>
            }
          />
        </>
      ) : null}
      {reviews ? (
        <StatusCard label="Learned answers to review" value={candidates.data ?? "…"}>
          <Link href="/knowledge/candidates" className={LINK}>
            Review
          </Link>
        </StatusCard>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------
// Questions the chatbot could not answer (this month, most asked first)
// ---------------------------------------------------------------------
function Unanswered({ bot }: { bot: string | undefined }) {
  const can = usePermissions();
  if (!can("viewAnalytics")) return null;
  return <UnansweredList bot={bot} canAdd={can("editSources")} />;
}

function UnansweredList({ bot, canAdd }: { bot: string | undefined; canAdd: boolean }) {
  const questions = useUnansweredQuestions(THIS_MONTH(), 1);
  const items = questions.data?.items.slice(0, 3) ?? [];
  return (
    <section
      aria-labelledby="unanswered-title"
      className="nexora-glass min-w-0 flex-[2_1_420px] rounded-2xl px-6 py-[22px]"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="unanswered-title" className="text-lg font-semibold">
          Questions {bot ?? "the chatbot"} couldn&apos;t answer
        </h2>
        <Link href="/analytics" className={`text-[13px] ${LINK}`}>
          All in Analytics
        </Link>
      </div>
      {questions.isError ? (
        <p className="mt-3 text-sm text-[#b3261e]">{errorMessage(questions.error)}</p>
      ) : items.length === 0 ? (
        <p className="mt-3.5 text-sm text-nx-muted dark:text-[#9fc0c8]">
          {questions.isPending ? "Loading…" : "None this month."}
        </p>
      ) : (
        <ul className="mt-3.5 flex flex-col">
          {items.map((item) => (
            <li
              key={item.question}
              className="flex flex-wrap items-center gap-3 border-t border-[#edf2f4] py-3 dark:border-nx-line-dark"
            >
              <span className="min-w-0 flex-[1_1_220px] text-sm break-words">
                &ldquo;{item.question}&rdquo;
              </span>
              <span className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                Asked {item.count}× · {formatDate(item.last_asked_at)}
              </span>
              {canAdd ? (
                <Link href="/knowledge" className={`text-[13px] ${LINK}`}>
                  Add knowledge
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
