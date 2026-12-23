"use client";

/** Knowledge (F03): add websites and documents, review them and watch them get ready. */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useId, useState } from "react";

import { AddSourceForm } from "@/components/knowledge/AddSourceForm";
import { SourceList } from "@/components/knowledge/SourceList";
import { STATUS_INFO } from "@/components/knowledge/StatusBadge";
import { Pagination } from "@/components/Pagination";
import { Button, Card, FormMessage, Spinner } from "@/components/ui";
import { PAGE_SIZE, type KnowledgeSourceStatus, type KnowledgeSourceType } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { isMoving, useSources } from "@/lib/knowledge";
import { usePermissions } from "@/lib/roles";
import { useFlash } from "@/lib/use-flash";

export default function KnowledgePage() {
  const can = usePermissions();
  if (!can("viewSources")) {
    return <FormMessage kind="error">Your role has no access to knowledge sources.</FormMessage>;
  }
  const props = {
    canEdit: can("editSources"),
    canReview: can("reviewSources"),
    canReviewCandidates: can("reviewCandidates"),
  };
  // ?status=pending (from the notification bell) reads search params: needs Suspense
  return (
    <Suspense fallback={<Knowledge {...props} initialStatus="" />}>
      <KnowledgeFromUrl {...props} />
    </Suspense>
  );
}

function KnowledgeFromUrl(props: KnowledgeProps) {
  const wanted = useSearchParams()?.get("status") ?? "";
  const status = wanted in STATUS_INFO ? (wanted as KnowledgeSourceStatus) : "";
  // A new ?status= (e.g. a click in the bell while already here) starts the list again
  return <Knowledge key={status} {...props} initialStatus={status} />;
}

type KnowledgeProps = { canEdit: boolean; canReview: boolean; canReviewCandidates: boolean };

function Knowledge({
  canEdit,
  canReview,
  canReviewCandidates,
  initialStatus,
}: KnowledgeProps & { initialStatus: KnowledgeSourceStatus | "" }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<KnowledgeSourceStatus | "">(initialStatus);
  const [type, setType] = useState<KnowledgeSourceType | "">("");
  const statusId = useId();
  const typeId = useId();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useFlash<string>();
  const sources = useSources({ page, status: status || undefined, type: type || undefined });
  const moving = sources.data?.items.some(isMoving) ?? false;

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Knowledge</h1>
          <p className="text-slate-600">
            Websites and documents your chatbot answers from. New sources and new versions wait for
            an owner or admin to approve them.
          </p>
          {canReviewCandidates ? (
            <Link
              href="/knowledge/candidates"
              className="text-sm font-medium text-indigo-700 hover:underline"
            >
              Review answers offered by agents
            </Link>
          ) : null}
        </div>
        {canEdit && !adding ? (
          <Button className="shrink-0" onClick={() => setAdding(true)}>
            Add source
          </Button>
        ) : null}
      </div>

      {added ? (
        <FormMessage kind="success">
          &quot;{added}&quot; was added and is waiting for review.
        </FormMessage>
      ) : null}

      {adding ? (
        <Card title="Add a source">
          <AddSourceForm
            onAdded={(name) => {
              setAdded(name);
              setAdding(false);
            }}
          />
          <div className="mt-3">
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Close
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-end gap-4 text-sm">
        <div className="flex flex-col gap-1">
          <label htmlFor={statusId}>Status</label>
          <select
            id={statusId}
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as KnowledgeSourceStatus | "");
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-2"
          >
            <option value="">All</option>
            {(Object.keys(STATUS_INFO) as KnowledgeSourceStatus[]).map((value) => (
              <option key={value} value={value}>
                {STATUS_INFO[value].label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={typeId}>Type</label>
          <select
            id={typeId}
            value={type}
            onChange={(event) => {
              setType(event.target.value as KnowledgeSourceType | "");
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-2"
          >
            <option value="">All</option>
            <option value="url">Websites</option>
            <option value="file">Documents</option>
            <option value="learned_answer">Learned answers</option>
          </select>
        </div>
        {moving ? (
          <p role="status" className="ml-auto text-slate-600">
            Processing… this list updates by itself.
          </p>
        ) : null}
      </div>

      {sources.isPending ? <Spinner /> : null}
      {sources.isError ? (
        <FormMessage kind="error">{errorMessage(sources.error)}</FormMessage>
      ) : null}
      {sources.data ? (
        <>
          <SourceList sources={sources.data.items} canEdit={canEdit} canReview={canReview} />
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={sources.data.total}
            onChange={setPage}
          />
        </>
      ) : null}
    </>
  );
}
