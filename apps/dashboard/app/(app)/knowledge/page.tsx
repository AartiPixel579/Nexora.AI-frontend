"use client";

/** Knowledge (F03): add websites and documents, review them and watch them get ready. */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useId, useState } from "react";

import { AddSourceForm } from "@/components/knowledge/AddSourceForm";
import { SourceList } from "@/components/knowledge/SourceList";
import { STATUS_INFO } from "@/components/knowledge/StatusBadge";
import { Pagination } from "@/components/Pagination";
import {
  Button,
  Card,
  FormMessage,
  PageHeader,
  SearchField,
  Segmented,
  Spinner,
} from "@/components/ui";
import { PAGE_SIZE, type KnowledgeSourceStatus, type KnowledgeSourceType } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSourceCount, useSources } from "@/lib/knowledge";
import { usePermissions } from "@/lib/roles";
import { useDebounced } from "@/lib/use-debounced";
import { useFlash } from "@/lib/use-flash";

export default function KnowledgePage() {
  const can = usePermissions();
  if (!can("viewSources")) {
    return <FormMessage kind="error">Your role has no access to knowledge sources.</FormMessage>;
  }
  const props = {
    canEdit: can("editSources"),
    canReview: can("reviewSources"),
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

type KnowledgeProps = { canEdit: boolean; canReview: boolean };

/** The status tabs (mockup); other statuses are seen under "All sources". */
type StatusTab = "" | "pending" | "failed";

function Knowledge({
  canEdit,
  canReview,
  initialStatus,
}: KnowledgeProps & { initialStatus: KnowledgeSourceStatus | "" }) {
  const can = usePermissions();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<KnowledgeSourceStatus | "">(initialStatus);
  const [type, setType] = useState<KnowledgeSourceType | "">("");
  const [search, setSearch] = useState("");
  const words = useDebounced(search);
  const typeId = useId();
  const [adding, setAdding] = useState<"url" | "file" | null>(null);
  const [added, setAdded] = useFlash<string>();
  const sources = useSources({
    page,
    status: status || undefined,
    type: type || undefined,
    search: words,
  });
  const all = useSourceCount(undefined, true);
  const waiting = useSourceCount("pending", true);
  const failed = useSourceCount("failed", true);
  const tabs: { value: StatusTab; label: string; count?: number | null }[] = [
    { value: "", label: "All sources", count: all.data },
    { value: "pending", label: "Waiting for approval", count: waiting.data },
    { value: "failed", label: "Failed", count: failed.data },
  ];

  return (
    <>
      <PageHeader
        title="Knowledge"
        description="Websites and documents your assistant answers from. New sources go live once an owner or admin approves them."
        actions={
          <>
            {can("viewKnowledgeSettings") ? (
              <Link
                href="/knowledge/settings"
                className="inline-flex min-h-10 items-center rounded-[10px] px-3 text-sm font-semibold text-nx-muted hover:text-nx-ink dark:text-[#9fc0c8] dark:hover:text-white"
              >
                Settings
              </Link>
            ) : null}
            {canEdit && !adding ? (
              <>
                <Button variant="secondary" onClick={() => setAdding("url")}>
                  Add website
                </Button>
                <Button onClick={() => setAdding("file")}>Upload documents</Button>
              </>
            ) : null}
          </>
        }
      />

      {added ? (
        <FormMessage kind="success">
          &quot;{added}&quot; was added and is waiting for review.
        </FormMessage>
      ) : null}

      {adding ? (
        <Card title="Add a source">
          <AddSourceForm
            initialTab={adding}
            onAdded={(name) => {
              setAdded(name);
              setAdding(null);
            }}
          />
          <div className="mt-3">
            <Button variant="secondary" onClick={() => setAdding(null)}>
              Close
            </Button>
          </div>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Segmented
          label="Status"
          value={(tabs.some((tab) => tab.value === status) ? status : "") as StatusTab}
          options={tabs}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SearchField
            label="Search sources"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            className="w-60"
          />
          <label htmlFor={typeId} className="font-semibold">
            Type
          </label>
          <select
            id={typeId}
            value={type}
            onChange={(event) => {
              setType(event.target.value as KnowledgeSourceType | "");
              setPage(1);
            }}
            className="min-h-10 rounded-[10px] border border-nx-field bg-white px-3 py-2 dark:border-[#2a4b55] dark:bg-nx-navy"
          >
            <option value="">All</option>
            <option value="url">Website</option>
            <option value="file">Document</option>
            <option value="learned_answer">Learned answer</option>
          </select>
        </div>
      </div>

      {sources.isPending ? <Spinner /> : null}
      {sources.isError ? (
        <FormMessage kind="error">{errorMessage(sources.error)}</FormMessage>
      ) : null}
      {sources.data ? (
        <>
          {sources.data.items.length === 0 && words.trim() ? (
            <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
              No sources match &quot;{words.trim()}&quot;.
            </p>
          ) : (
            <SourceList sources={sources.data.items} canEdit={canEdit} canReview={canReview} />
          )}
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
