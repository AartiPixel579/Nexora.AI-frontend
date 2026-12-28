"use client";

/**
 * Learned answers (F07, decision 0012, from the BRD and the mockup): the feedback loop.
 * When a handoff specialist answers a handed-off question and resolves it, or a teammate
 * writes an answer to a question the assistant could not answer (backend 0037, the
 * "Unanswered questions" tab), the answer waits here. Knowledge editors can edit it; an owner or admin approves it into Knowledge (then the
 * assistant answers that question itself) or rejects it.
 */
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";

import { CandidateList } from "@/components/candidates/CandidateList";
import { UnansweredList } from "@/components/candidates/UnansweredList";
import { Pagination } from "@/components/Pagination";
import { FormMessage, PageHeader, Spinner } from "@/components/ui";
import { PAGE_SIZE, type CandidateStatus } from "@/lib/api";
import { periodRange, useUnansweredQuestions } from "@/lib/analytics";
import { useCandidateCount, useCandidates } from "@/lib/candidates";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";

const LOOP = [
  ["Your assistant can't answer", "the question is listed here, or handed to a person"],
  ["Someone writes the answer", "you here, or a specialist from the handoff inbox"],
  ["You review it here", "approve, edit or reject"],
  ["It joins knowledge", "for every future visitor"],
] as const;

type TabId = CandidateStatus | "unanswered";

const TABS: { status: CandidateStatus; label: string; empty: string }[] = [
  {
    status: "pending",
    label: "Waiting for review",
    empty: "When your team answers a handed-off question, it shows up here for review.",
  },
  { status: "approved", label: "Approved", empty: "No approved answers yet." },
  { status: "rejected", label: "Rejected", empty: "No rejected answers." },
];

export default function LearnedAnswersPage() {
  const can = usePermissions();
  if (!can("reviewCandidates")) {
    return <FormMessage kind="error">Your role has no access to learned answers.</FormMessage>;
  }
  const props = { canApprove: can("approveCandidates"), canWrite: can("writeAnswers") };
  // ?tab=unanswered (home page "Write an answer") reads search params: needs Suspense
  return (
    <Suspense fallback={<LearnedAnswers {...props} />}>
      <LearnedAnswersFromUrl {...props} />
    </Suspense>
  );
}

function LearnedAnswersFromUrl(props: { canApprove: boolean; canWrite: boolean }) {
  const wanted = useSearchParams()?.get("tab");
  const initialTab: TabId = wanted === "unanswered" && props.canWrite ? "unanswered" : "pending";
  return <LearnedAnswers key={initialTab} {...props} initialTab={initialTab} />;
}

function LearnedAnswers({
  canApprove,
  canWrite,
  initialTab = "pending",
}: {
  canApprove: boolean;
  canWrite: boolean;
  initialTab?: TabId;
}) {
  const [page, setPage] = useState(1);
  const [tabId, setTabId] = useState<TabId>(initialTab);
  const status: CandidateStatus = tabId === "unanswered" ? "pending" : tabId;
  const candidates = useCandidates({ page, status });
  // The last 30 days, fixed when the page opens
  const [period] = useState(() => periodRange("last_30_days", new Date()));
  const [unansweredPage, setUnansweredPage] = useState(1);
  const unanswered = useUnansweredQuestions(period, unansweredPage, canWrite);
  // On the "Waiting for review" tab the list itself says how many; elsewhere ask for the count
  const waiting = useCandidateCount("pending", status !== "pending");
  const tab = TABS.find((item) => item.status === tabId) ?? TABS[0];

  return (
    <>
      <PageHeader
        title="Learned answers"
        description={
          canApprove
            ? "Answers your team wrote for questions the assistant could not answer wait here. Approve one and your assistant answers that question itself next time."
            : "Answers your team wrote for questions the assistant could not answer wait here. You can improve them; an owner or admin approves them into Knowledge."
        }
      />

      <ol
        aria-label="How learned answers work"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {LOOP.map(([title, detail], index) => (
          <li
            key={title}
            className="flex items-start gap-3 rounded-2xl border border-nx-line bg-white px-4 py-3 dark:border-nx-line-dark dark:bg-nx-card-dark"
          >
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-nx-tint text-sm font-bold text-nx-teal dark:bg-[#16424d] dark:text-nx-cyan"
            >
              {index + 1}
            </span>
            <span className="text-sm">
              <span className="block font-semibold text-nx-ink dark:text-white">{title}</span>
              <span className="text-nx-muted dark:text-[#9fc0c8]">{detail}</span>
            </span>
          </li>
        ))}
      </ol>

      <div
        role="tablist"
        aria-label="Review status"
        className="flex gap-1 border-b border-nx-line dark:border-nx-line-dark"
      >
        {/* Waiting for review · Unanswered questions (0037) · Approved · Rejected */}
        {[TABS[0], "unanswered" as const, ...TABS.slice(1)].map((item) => {
          if (item === "unanswered") {
            if (!canWrite) return null;
            return (
              <TabButton
                key="unanswered"
                selected={tabId === "unanswered"}
                onClick={() => setTabId("unanswered")}
              >
                Unanswered questions
                {unanswered.data ? ` · ${unanswered.data.total}` : ""}
              </TabButton>
            );
          }
          const count =
            item.status !== "pending"
              ? undefined
              : status === "pending"
                ? candidates.data?.total
                : waiting.data;
          return (
            <TabButton
              key={item.status}
              selected={item.status === tabId}
              onClick={() => {
                setTabId(item.status);
                setPage(1);
              }}
            >
              {item.label}
              {count !== undefined ? ` · ${count}` : ""}
            </TabButton>
          );
        })}
      </div>

      {tabId === "unanswered" ? (
        <div role="tabpanel" aria-label="Unanswered questions" className="flex flex-col gap-4">
          <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
            Questions your assistant could not answer in the last 30 days, most asked first. Write
            the answer once and it can answer them from now on, after review.
          </p>
          {unanswered.isPending ? <Spinner /> : null}
          {unanswered.isError ? (
            <FormMessage kind="error">{errorMessage(unanswered.error)}</FormMessage>
          ) : null}
          {unanswered.data ? (
            <>
              <UnansweredList questions={unanswered.data.items} />
              <Pagination
                page={unansweredPage}
                pageSize={PAGE_SIZE}
                total={unanswered.data.total}
                onChange={setUnansweredPage}
              />
            </>
          ) : null}
        </div>
      ) : (
        <div role="tabpanel" aria-label={tab.label} className="flex flex-col gap-4">
          {candidates.isPending ? <Spinner /> : null}
          {candidates.isError ? (
            <FormMessage kind="error">{errorMessage(candidates.error)}</FormMessage>
          ) : null}
          {candidates.data ? (
            <>
              <CandidateList
                candidates={candidates.data.items}
                canApprove={canApprove}
                emptyText={tab.empty}
              />
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={candidates.data.total}
                onChange={setPage}
              />
            </>
          ) : null}
        </div>
      )}
    </>
  );
}

function TabButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
        selected
          ? "border-nx-teal text-nx-teal dark:border-nx-cyan dark:text-nx-cyan"
          : "border-transparent text-nx-muted hover:text-nx-ink dark:text-[#9fc0c8] dark:hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}
