"use client";

/** Knowledge (F03): add websites and documents, review them and watch them get ready. */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useId, useState } from "react";

import { UploadBar, WebsiteBar, useFilePicker } from "@/components/knowledge/QuickAdd";
import { SourceList } from "@/components/knowledge/SourceList";
import { STATUS_INFO } from "@/components/knowledge/StatusBadge";
import { Pagination } from "@/components/Pagination";
import { Button, FormMessage, PageHeader, SearchField, Spinner } from "@/components/ui";
import { PAGE_SIZE, type KnowledgeSourceStatus, type KnowledgeSourceType } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useSources } from "@/lib/knowledge";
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
  const statusId = useId();
  // A website line, or the files just chosen in the computer's file picker
  const [adding, setAdding] = useState<"url" | File[] | null>(null);
  const [added, setAdded] = useFlash<string>();
  const [picks, setPicks] = useState(0); // a new choice starts a fresh bar
  const picker = useFilePicker((files) => {
    setAdded(null);
    setAdding(files);
    setPicks((count) => count + 1);
  });
  const sources = useSources({
    page,
    status: status || undefined,
    type: type || undefined,
    search: words,
  });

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
                <Button
                  variant="secondary"
                  onClick={() => {
                    setAdded(null);
                    setAdding("url");
                  }}
                >
                  Add website
                </Button>
                <Button onClick={picker.open}>Upload documents</Button>
              </>
            ) : null}
          </>
        }
      />

      {picker.element}
      {added ? <FormMessage kind="success">{added}</FormMessage> : null}

      {adding === "url" ? (
        <WebsiteBar
          onBack={() => setAdding(null)}
          onAdded={(name) => {
            setAdded(`"${name}" was added and is waiting for review.`);
            setAdding(null);
          }}
        />
      ) : adding ? (
        <UploadBar
          key={picks}
          files={adding}
          onBack={() => setAdding(null)}
          onAdded={(names) => {
            setAdded(
              names.length === 1
                ? `"${names[0]}" was added and is waiting for review.`
                : `${names.length} documents were added and are waiting for review.`,
            );
            if (names.length === adding.length) setAdding(null);
          }}
        />
      ) : null}

      {/* One line: search, then the Status and Type dropdowns (Aarti: keep the dropdown) */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <SearchField
          label="Search sources"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          className="w-64"
        />
        <span className="grow" />
        <label htmlFor={statusId} className="font-semibold">
          Status
        </label>
        <select
          id={statusId}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as KnowledgeSourceStatus | "");
            setPage(1);
          }}
          className="min-h-10 rounded-[10px] border border-nx-field bg-white px-3 py-2 dark:border-[#2a4b55] dark:bg-nx-navy"
        >
          <option value="">All</option>
          {(Object.keys(STATUS_INFO) as KnowledgeSourceStatus[]).map((value) => (
            <option key={value} value={value}>
              {STATUS_INFO[value].label}
            </option>
          ))}
        </select>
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
