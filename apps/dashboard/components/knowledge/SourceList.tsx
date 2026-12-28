"use client";

/**
 * Knowledge sources with their status and the actions each role may take (F03):
 * approve / reject (owner, admin), rename, new version, ask to delete with a reason (also
 * knowledge editors). Requests (delete, make an older version live, restore a deleted source)
 * wait for an owner or admin, who see the reason and approve or reject (decision 0027).
 * Deleted sources stay listed and can be restored for 30 days (decision 0034).
 * Shown as a table (decision 0011, from the BRD): approve and reject stay on the row, the other
 * actions (Delete too) are in each row's "More actions" menu.
 */
import { useId, useRef, useState } from "react";

import type { KnowledgeSource } from "@/lib/api";
import { ApiError, errorMessage } from "@/lib/errors";
import { formatBytes, formatShort } from "@/lib/format";
import {
  DOCUMENT_TYPES,
  canHaveNewVersion,
  canRestore,
  checkDocumentFile,
  hasHistory,
  isRemoved,
  pageProgress,
  pagesText,
  requestText,
  requestWhat,
  restoreText,
  sourceAcknowledgement,
  sourceAddedLines,
  waitingRequest,
  useApproveRequest,
  useApproveSource,
  useAskChange,
  useNewVersion,
  useRejectRequest,
  useRejectSource,
  useUpdateSource,
} from "@/lib/knowledge";

import { ConfirmDialog } from "../ConfirmDialog";
import { MenuItem, RowMenu } from "../RowMenu";
import { Button, FormMessage, TextField } from "../ui";
import { SourceHistory } from "./SourceHistory";
import { SourcePreview } from "./SourcePreview";
import { StatusBadge } from "./StatusBadge";

const SOURCE_CONFLICT =
  "This source changed in the meantime (perhaps someone else just acted on it). The list has been reloaded.";

const TYPE_LABELS = { url: "Website", file: "Document", learned_answer: "Learned answer" } as const;

/** The small badge in front of a source's name, as in the mockup (decision 0015). */
function typeBadge(source: KnowledgeSource): string {
  if (source.type === "url") return "WEB";
  if (source.type === "learned_answer") return "Q&A";
  const extension = source.file_name?.split(".").pop()?.toLowerCase() ?? "";
  if (extension === "pdf") return "PDF";
  if (extension === "doc" || extension === "docx") return "DOC";
  if (extension === "txt" || extension === "md") return "TXT";
  return "FILE";
}

type Props = {
  sources: KnowledgeSource[];
  canEdit: boolean;
  canReview: boolean;
};

type Pending =
  | { action: "reject"; source: KnowledgeSource }
  | { action: "delete"; source: KnowledgeSource }
  | { action: "undelete"; source: KnowledgeSource }
  | { action: "recrawl"; source: KnowledgeSource }
  | { action: "rejectRequest"; source: KnowledgeSource; requestId: string };

const TITLES = {
  reject: (name: string) => `Reject "${name}"?`,
  delete: (name: string) => `Ask to delete "${name}"?`,
  undelete: (name: string) => `Ask to restore "${name}"?`,
  recrawl: (name: string) => `Read "${name}" again?`,
  rejectRequest: () => "Reject this request?",
} as const;
const CONFIRM_LABELS = {
  reject: "Reject",
  delete: "Send request",
  undelete: "Send request",
  recrawl: "Read again",
  rejectRequest: "Reject request",
} as const;
const REASON_LABELS = {
  reject: "Reason (shown in the list)",
  delete: "Why should it be deleted? (shown to the approver)",
  undelete: "Why should it come back? (shown to the approver)",
  rejectRequest: "Why? (shown in the list)",
} as const;

export function SourceList({ sources, canEdit, canReview }: Props) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<KnowledgeSource | null>(null);
  const [historyOf, setHistoryOf] = useState<KnowledgeSource | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const approve = useApproveSource();
  const reject = useRejectSource();
  const ask = useAskChange();
  const approveRequest = useApproveRequest();
  const rejectRequest = useRejectRequest();
  const newVersion = useNewVersion();

  async function act<T>(work: () => Promise<T>, success: string | ((result: T) => string)) {
    setMessage(null);
    try {
      const result = await work();
      setMessage({
        kind: "success",
        text: typeof success === "string" ? success : success(result),
      });
    } catch (caught) {
      setMessage({ kind: "error", text: errorMessage(caught, { conflict: SOURCE_CONFLICT }) });
    }
  }

  async function runConfirmed() {
    if (!pending) return;
    const { action, source } = pending;
    if (action === "reject") {
      await act(
        () => reject.mutateAsync({ id: source.id, reason: reason.trim() }),
        `"${source.name}" was rejected.`,
      );
    } else if (action === "delete") {
      await act(
        () => ask.mutateAsync({ id: source.id, kind: "delete", reason: reason.trim() }),
        `Request sent: delete "${source.name}". An owner or admin must approve it.`,
      );
    } else if (action === "undelete") {
      await act(
        () => ask.mutateAsync({ id: source.id, kind: "undelete", reason: reason.trim() }),
        `Request sent: restore "${source.name}". An owner or admin must approve it.`,
      );
    } else if (action === "rejectRequest") {
      await act(
        () =>
          rejectRequest.mutateAsync({
            id: source.id,
            requestId: pending.requestId,
            reason: reason.trim(),
          }),
        `The request for "${source.name}" was rejected. Nothing changed.`,
      );
    } else {
      await act(
        () => newVersion.mutateAsync({ id: source.id }),
        (saved) => `"${source.name}" will be read again after approval (version ${saved.version}).`,
      );
    }
    setPending(null);
    setReason("");
  }

  if (sources.length === 0) {
    return <p className="text-sm text-slate-600">No sources here yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {message ? <FormMessage kind={message.kind}>{message.text}</FormMessage> : null}
      {/* Scrolls sideways only on small screens, so the row menus are never cut off */}
      <div className="rounded-2xl border border-nx-line bg-white max-lg:overflow-x-auto dark:border-nx-line-dark dark:bg-nx-card-dark">
        <table className="w-full text-left text-sm max-lg:min-w-[720px]">
          <thead className="[&>tr>th:first-child]:rounded-tl-2xl [&>tr>th:last-child]:rounded-tr-2xl bg-nx-page text-xs font-semibold whitespace-nowrap text-nx-muted dark:bg-[#0d222a] dark:text-[#9fc0c8]">
            <tr>
              <th scope="col" className="px-4 py-2.5">
                Source
              </th>
              <th scope="col" className="px-4 py-2.5">
                Status
              </th>
              <th scope="col" className="px-4 py-2.5">
                Pieces
              </th>
              <th scope="col" className="px-4 py-2.5">
                Last read
              </th>
              <th scope="col" className="px-4 py-2.5">
                Added · approved
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-nx-line dark:divide-nx-line-dark">
            {sources.map((source) => {
              const editable = canEdit && source.type !== "learned_answer";
              const busy = isRemoved(source);
              const waiting = waitingRequest(source);
              const requestLine = requestText(source);
              return (
                <tr key={source.id} aria-label={source.name} className="align-middle">
                  <td className="px-4 py-2.5">
                    <div className="flex max-w-[26rem] min-w-0 items-start gap-2.5">
                      <span
                        title={TYPE_LABELS[source.type]}
                        className={`mt-0.5 shrink-0 rounded-md px-1.5 py-1 text-[10px] font-bold tracking-wide ${
                          source.type === "url"
                            ? "bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
                            : source.type === "learned_answer"
                              ? "bg-nx-tint text-nx-teal dark:bg-[#16424d] dark:text-nx-cyan"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300"
                        }`}
                      >
                        <span aria-hidden="true">{typeBadge(source)}</span>
                        <span className="sr-only">{TYPE_LABELS[source.type]}</span>
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate font-semibold text-nx-ink dark:text-white">
                          {source.name}
                        </span>
                        <span className="truncate text-xs text-nx-muted dark:text-[#9fc0c8]">
                          {source.url ? (
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={source.url}
                              className="hover:underline"
                            >
                              {source.url.replace(/^https?:\/\/(www\.)?/, "")}
                            </a>
                          ) : (
                            [source.file_name, formatBytes(source.size_bytes)]
                              .filter(Boolean)
                              .join(" · ")
                          )}
                          {" · "}version {source.version}
                          {source.active_version !== null &&
                          source.active_version !== source.version
                            ? ` · version ${source.active_version} still answers`
                            : ""}
                        </span>
                        {restoreText(source) ? (
                          <span className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                            {restoreText(source)}
                          </span>
                        ) : null}
                        <PageProgress source={source} />
                        {source.status === "failed" && source.status_detail ? (
                          <span
                            title={source.status_detail}
                            className="line-clamp-2 text-xs text-red-700 dark:text-rose-300"
                          >
                            {source.status_detail}
                          </span>
                        ) : null}
                        {source.status === "rejected" && source.rejected_reason ? (
                          <span className="line-clamp-2 text-xs text-nx-muted dark:text-[#9fc0c8]">
                            Rejected: {source.rejected_reason}
                          </span>
                        ) : null}
                        {/* A deleted source or a refused request says why, in one short line
                            (full text on hover); older decisions are in History */}
                        {!waiting &&
                        requestLine &&
                        (isRemoved(source) || source.last_request?.state === "rejected") ? (
                          <span
                            title={requestLine}
                            className="line-clamp-2 text-xs text-nx-muted dark:text-[#9fc0c8]"
                          >
                            {requestLine}
                          </span>
                        ) : null}
                        {waiting && requestLine ? (
                          <div className="mt-1 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
                            <p className="min-w-0 flex-1">{requestLine}</p>
                            {canReview ? (
                              <>
                                <Button
                                  className="min-h-8! px-3! py-1!"
                                  onClick={() =>
                                    void act(
                                      () =>
                                        approveRequest.mutateAsync({
                                          id: source.id,
                                          requestId: waiting.id,
                                        }),
                                      (saved) => approvedText(saved, waiting.kind, waiting.version),
                                    )
                                  }
                                  disabled={approveRequest.isPending}
                                >
                                  Approve request
                                </Button>
                                <Button
                                  variant="secondary"
                                  className="min-h-8! px-3! py-1!"
                                  onClick={() =>
                                    setPending({
                                      action: "rejectRequest",
                                      source,
                                      requestId: waiting.id,
                                    })
                                  }
                                >
                                  Reject request
                                </Button>
                              </>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    {editing === source.id ? (
                      <EditSourceForm source={source} onDone={() => setEditing(null)} />
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <StatusBadge status={source.status} />
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-nx-ink tabular-nums dark:text-white">
                    {source.chunk_count !== null ? source.chunk_count : "—"}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-nx-ink dark:text-white">
                    {source.last_ingested_at ? formatShort(source.last_ingested_at) : "—"}
                  </td>
                  <td
                    className="max-w-[14rem] px-4 py-2.5 text-nx-ink dark:text-white"
                    title={sourceAcknowledgement(source)}
                  >
                    <AddedCell source={source} />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-2">
                      {/* A website that failed: read it again in one click (mockup) */}
                      {source.status === "failed" &&
                      source.type === "url" &&
                      editable &&
                      canHaveNewVersion(source) ? (
                        <Button
                          variant="secondary"
                          onClick={() => setPending({ action: "recrawl", source })}
                        >
                          Retry
                        </Button>
                      ) : null}
                      {canReview && source.status === "pending" ? (
                        <>
                          <Button
                            onClick={() =>
                              void act(
                                () => approve.mutateAsync(source.id),
                                `"${source.name}" was approved. Processing starts now.`,
                              )
                            }
                            disabled={approve.isPending}
                          >
                            Approve
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => setPending({ action: "reject", source })}
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      <RowMenu name={source.name}>
                        {!busy ? (
                          <MenuItem onClick={() => setPreviewing(source)}>Preview</MenuItem>
                        ) : null}
                        {hasHistory(source) ? (
                          <MenuItem onClick={() => setHistoryOf(source)}>History</MenuItem>
                        ) : null}
                        {editable && !busy ? (
                          <MenuItem
                            onClick={() => setEditing(editing === source.id ? null : source.id)}
                          >
                            Edit
                          </MenuItem>
                        ) : null}
                        {editable && canHaveNewVersion(source) ? (
                          source.type === "file" ? (
                            <NewFileVersion
                              source={source}
                              onDone={(text) => setMessage({ kind: "success", text })}
                              onError={(text) => setMessage({ kind: "error", text })}
                            />
                          ) : (
                            <MenuItem onClick={() => setPending({ action: "recrawl", source })}>
                              Read website again
                            </MenuItem>
                          )
                        ) : null}
                        {canEdit && canRestore(source) ? (
                          <MenuItem onClick={() => setPending({ action: "undelete", source })}>
                            Restore
                          </MenuItem>
                        ) : null}
                        {canEdit && !busy && !waiting ? (
                          <MenuItem danger onClick={() => setPending({ action: "delete", source })}>
                            Delete
                          </MenuItem>
                        ) : null}
                      </RowMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {previewing ? (
        <SourcePreview source={previewing} onClose={() => setPreviewing(null)} />
      ) : null}

      {historyOf ? (
        <SourceHistory
          source={historyOf}
          canEdit={canEdit}
          onAsked={(text) => setMessage({ kind: "success", text })}
          onClose={() => setHistoryOf(null)}
        />
      ) : null}

      {pending ? (
        <ConfirmDialog
          title={TITLES[pending.action](pending.source.name)}
          confirmLabel={CONFIRM_LABELS[pending.action]}
          danger={pending.action !== "recrawl" && pending.action !== "undelete"}
          busy={
            reject.isPending || ask.isPending || rejectRequest.isPending || newVersion.isPending
          }
          confirmDisabled={pending.action !== "recrawl" && !reason.trim()}
          extra={
            pending.action !== "recrawl" ? (
              <TextField
                label={REASON_LABELS[pending.action]}
                value={reason}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
              />
            ) : undefined
          }
          onConfirm={() => void runConfirmed()}
          onCancel={() => {
            setPending(null);
            setReason("");
          }}
        >
          {pending.action === "reject" ? (
            <p>The chatbot will not learn this source. You can upload a new version later.</p>
          ) : pending.action === "delete" ? (
            <p>
              An owner or admin must approve this first and will see your reason. After approval the
              chatbot <strong>stops using it</strong> at once and its content is removed. It can be{" "}
              <strong>restored for 30 days</strong>; after that it is removed permanently.
            </p>
          ) : pending.action === "undelete" ? (
            <p>
              An owner or admin must approve this first and will see your reason. After approval it
              comes back as a new version and is read again
              {pending.source.type === "url"
                ? " from the website as it is now (pages may have changed since it was deleted)"
                : ""}
              . The chatbot uses it again once it is ready.
            </p>
          ) : pending.action === "rejectRequest" ? (
            <p>
              Nothing changes. The person who asked
              {pending.source.last_request
                ? ` to ${requestWhat(pending.source.last_request)}`
                : ""}{" "}
              sees your reason in the list.
            </p>
          ) : (
            <p>
              The website is crawled again as a new version after an owner or admin approves it. The
              current version keeps answering until then.
            </p>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

/** The success message after approving a request. */
function approvedText(source: KnowledgeSource, kind: string, version: number | null): string {
  if (kind === "delete") {
    return `"${source.name}" is being deleted. It can be restored for 30 days; after that it is removed permanently.`;
  }
  if (kind === "undelete") {
    return source.status === "pending"
      ? `"${source.name}" was restored. It was never approved, so it waits for approval again.`
      : `"${source.name}" was restored and is being read again. The chatbot uses it once it is ready.`;
  }
  return `Version ${version} of "${source.name}" is being read again. The chatbot switches to it when it is ready.`;
}

/**
 * Fast-first progress (decision 0015): "12 of 25 pages ready" with a bar while partly ready,
 * and the pages that could not be read (partly ready or ready). Nothing for DOCX files,
 * learned answers, or before the worker reports pages.
 */
/** "Laxmi (Knowledge editor)" and, smaller, "Approved by Aarti Goyal" (mockup). */
function AddedCell({ source }: { source: KnowledgeSource }) {
  const { added, reviewed } = sourceAddedLines(source);
  if (!added && !reviewed) return <>—</>;
  return (
    <div className="flex flex-col">
      {added ? <span className="truncate">{added}</span> : null}
      {reviewed ? (
        <span className="truncate text-xs text-nx-muted dark:text-[#9fc0c8]">{reviewed}</span>
      ) : null}
    </div>
  );
}

function PageProgress({ source }: { source: KnowledgeSource }) {
  const progress = pageProgress(source);
  if (!progress) return null;
  const reading = source.status === "partially_ready";
  const showFailed =
    progress.failed > 0 && (source.status === "partially_ready" || source.status === "ready");
  if (!reading && !showFailed) return null;

  return (
    <div className="flex flex-col gap-1">
      {reading ? (
        <div className="flex items-center gap-3">
          <progress
            aria-label={`Pages of ${source.name} ready`}
            value={progress.ready}
            max={progress.total}
            className="h-2 w-40 overflow-hidden rounded-full accent-teal-600"
          />
          <span className="text-xs text-slate-700">
            {progress.ready} of {pagesText(progress.total)} ready
          </span>
        </div>
      ) : null}
      {showFailed ? (
        <p className="text-xs text-amber-800">
          {pagesText(progress.failed)} could not be read
          {source.status_detail ? `: ${source.status_detail}` : "."}
        </p>
      ) : null}
    </div>
  );
}

function NewFileVersion({
  source,
  onDone,
  onError,
}: {
  source: KnowledgeSource;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const newVersion = useNewVersion();

  async function upload(file: File | undefined) {
    if (!file) return;
    const problem = checkDocumentFile(file);
    if (problem) return onError(problem);
    try {
      const saved = await newVersion.mutateAsync({ id: source.id, file });
      onDone(`New version ${saved.version} of "${source.name}" is waiting for review.`);
    } catch (caught) {
      const fields = caught instanceof ApiError ? Object.values(caught.fields) : [];
      onError(fields[0] ?? errorMessage(caught, { conflict: SOURCE_CONFLICT }));
    }
  }

  return (
    <>
      <label htmlFor={inputId} className="sr-only">
        New version of {source.name}
      </label>
      <input
        id={inputId}
        ref={input}
        type="file"
        accept={Object.keys(DOCUMENT_TYPES).join(",")}
        className="hidden"
        onChange={(event) => {
          void upload(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <MenuItem disabled={newVersion.isPending} onClick={() => input.current?.click()}>
        {newVersion.isPending ? "Uploading…" : "Upload new version"}
      </MenuItem>
    </>
  );
}

function EditSourceForm({ source, onDone }: { source: KnowledgeSource; onDone: () => void }) {
  const [name, setName] = useState(source.name);
  const [url, setUrl] = useState(source.url ?? "");
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateSource();
  // The address can only change before the source was approved
  const urlEditable = source.type === "url" && source.status === "pending";

  async function save() {
    setError(null);
    try {
      await update.mutateAsync({
        id: source.id,
        name: name.trim(),
        ...(urlEditable && url.trim() !== source.url ? { url: url.trim() } : {}),
      });
      onDone();
    } catch (caught) {
      const fields = caught instanceof ApiError ? Object.values(caught.fields) : [];
      setError(fields[0] ?? errorMessage(caught, { conflict: SOURCE_CONFLICT }));
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-3 rounded-md border border-slate-200 p-4">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <TextField
        label="Name"
        value={name}
        maxLength={200}
        onChange={(event) => setName(event.target.value)}
      />
      {urlEditable ? (
        <TextField
          label="Website address"
          type="url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      ) : null}
      <div className="flex gap-2">
        <Button onClick={() => void save()} disabled={update.isPending || !name.trim()}>
          {update.isPending ? "Saving…" : "Save changes"}
        </Button>
        <Button variant="secondary" onClick={onDone} disabled={update.isPending}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
