"use client";

/**
 * Learned answers (F07, decision 0012, from the BRD and the mockup): the feedback loop.
 * When a handoff specialist answers a handed-off question and resolves it, the answer waits
 * here. Knowledge editors can edit it; an owner or admin approves it into Knowledge (then the
 * assistant answers that question itself) or rejects it.
 */
import { useState } from "react";

import { CandidateList } from "@/components/candidates/CandidateList";
import { Pagination } from "@/components/Pagination";
import { FormMessage, PageHeader, Spinner } from "@/components/ui";
import { PAGE_SIZE, type CandidateStatus } from "@/lib/api";
import { useCandidateCount, useCandidates } from "@/lib/candidates";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";

const LOOP = [
  ["Your assistant can't answer", "and hands the question to a person by query type"],
  ["A specialist replies", "from the handoff inbox"],
  ["You review it here", "approve, edit or reject"],
  ["It joins knowledge", "for every future visitor"],
] as const;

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
  return <LearnedAnswers canApprove={can("approveCandidates")} />;
}

function LearnedAnswers({ canApprove }: { canApprove: boolean }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<CandidateStatus>("pending");
  const candidates = useCandidates({ page, status });
  // On the "Waiting for review" tab the list itself says how many; elsewhere ask for the count
  const waiting = useCandidateCount("pending", status !== "pending");
  const tab = TABS.find((item) => item.status === status) ?? TABS[0];

  return (
    <>
      <PageHeader
        title="Learned answers"
        description={
          canApprove
            ? "When your team answers a handed-off question, the answer waits here. Approve it and your assistant answers that question itself next time."
            : "When your team answers a handed-off question, the answer waits here. You can improve it; an owner or admin approves it into Knowledge."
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
        {TABS.map((item) => {
          const selected = item.status === status;
          const count =
            item.status !== "pending"
              ? undefined
              : status === "pending"
                ? candidates.data?.total
                : waiting.data;
          return (
            <button
              key={item.status}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setStatus(item.status);
                setPage(1);
              }}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                selected
                  ? "border-nx-teal text-nx-teal dark:border-nx-cyan dark:text-nx-cyan"
                  : "border-transparent text-nx-muted hover:text-nx-ink dark:text-[#9fc0c8] dark:hover:text-white"
              }`}
            >
              {item.label}
              {count !== undefined ? ` · ${count}` : ""}
            </button>
          );
        })}
      </div>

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
    </>
  );
}
