"use client";

/** Learned answers (F07): review agent answers offered as knowledge, then approve or reject. */
import Link from "next/link";
import { useId, useState } from "react";

import { CandidateList } from "@/components/candidates/CandidateList";
import { CANDIDATE_STATUS_INFO } from "@/components/candidates/CandidateStatusBadge";
import { Pagination } from "@/components/Pagination";
import { FormMessage, Spinner } from "@/components/ui";
import { PAGE_SIZE, type CandidateStatus } from "@/lib/api";
import { useCandidates } from "@/lib/candidates";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";

export default function CandidatesPage() {
  const can = usePermissions();
  if (!can("reviewCandidates")) {
    return <FormMessage kind="error">Your role has no access to learned answers.</FormMessage>;
  }
  return <Candidates />;
}

function Candidates() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<CandidateStatus | "">("pending");
  const statusId = useId();
  const candidates = useCandidates({ page, status: status || undefined });

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Learned answers</h1>
        <p className="text-slate-600">
          When handoff specialists solve a ticket, they can offer their answer to the chatbot. Check
          each one: approved answers are added to{" "}
          <Link href="/knowledge" className="font-medium text-indigo-700 hover:underline">
            Knowledge
          </Link>{" "}
          and every end user can get them.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4 text-sm">
        <div className="flex flex-col gap-1">
          <label htmlFor={statusId}>Status</label>
          <select
            id={statusId}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as CandidateStatus | "");
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-2"
          >
            {(Object.keys(CANDIDATE_STATUS_INFO) as CandidateStatus[]).map((value) => (
              <option key={value} value={value}>
                {CANDIDATE_STATUS_INFO[value].label}
              </option>
            ))}
            <option value="">All</option>
          </select>
        </div>
      </div>

      {candidates.isPending ? <Spinner /> : null}
      {candidates.isError ? (
        <FormMessage kind="error">{errorMessage(candidates.error)}</FormMessage>
      ) : null}
      {candidates.data ? (
        <>
          <CandidateList candidates={candidates.data.items} />
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={candidates.data.total}
            onChange={setPage}
          />
        </>
      ) : null}
    </>
  );
}
