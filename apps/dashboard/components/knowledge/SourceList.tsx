"use client";

/**
 * Knowledge sources with their status and the actions each role may take (F03):
 * approve / reject (owner, admin), rename, new version, delete (also knowledge editors).
 */
import { useId, useRef, useState } from "react";

import type { KnowledgeSource } from "@/lib/api";
import { ApiError, errorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import {
  DOCUMENT_TYPES,
  canHaveNewVersion,
  checkDocumentFile,
  hasHistory,
  pageProgress,
  pagesText,
  sourceAcknowledgement,
  useApproveSource,
  useDeleteSource,
  useNewVersion,
  useRejectSource,
  useUpdateSource,
} from "@/lib/knowledge";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage, TextField } from "../ui";
import { SourceHistory } from "./SourceHistory";
import { SourcePreview } from "./SourcePreview";
import { StatusBadge } from "./StatusBadge";

const SOURCE_CONFLICT =
  "This source changed in the meantime (perhaps someone else just acted on it). The list has been reloaded.";

const TYPE_LABELS = { url: "Website", file: "Document", learned_answer: "Learned answer" } as const;

type Props = {
  sources: KnowledgeSource[];
  canEdit: boolean;
  canReview: boolean;
};

type Pending =
  | { action: "reject"; source: KnowledgeSource }
  | { action: "delete"; source: KnowledgeSource }
  | { action: "recrawl"; source: KnowledgeSource };

export function SourceList({ sources, canEdit, canReview }: Props) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [reason, setReason] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<KnowledgeSource | null>(null);
  const [historyOf, setHistoryOf] = useState<KnowledgeSource | null>(null);
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const approve = useApproveSource();
  const reject = useRejectSource();
  const remove = useDeleteSource();
  const newVersion = useNewVersion();

  async function act(work: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await work();
      setMessage({ kind: "success", text: success });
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
      await act(() => remove.mutateAsync(source.id), `"${source.name}" is being deleted.`);
    } else {
      await act(
        () => newVersion.mutateAsync({ id: source.id }),
        `"${source.name}" will be read again after approval (version ${source.version + 1}).`,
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
      <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {sources.map((source) => {
          const editable = canEdit && source.type !== "learned_answer";
          const busy = source.status === "deleting";
          return (
            <li key={source.id} aria-label={source.name} className="flex flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-medium">{source.name}</span>
                <span className="text-xs text-slate-500">{TYPE_LABELS[source.type]}</span>
                <StatusBadge status={source.status} />
                <span className="ml-auto flex flex-wrap gap-2">
                  {!busy ? (
                    <Button variant="secondary" onClick={() => setPreviewing(source)}>
                      Preview
                    </Button>
                  ) : null}
                  {hasHistory(source) ? (
                    <Button variant="secondary" onClick={() => setHistoryOf(source)}>
                      History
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
                  {editable && !busy ? (
                    <Button
                      variant="secondary"
                      onClick={() => setEditing(editing === source.id ? null : source.id)}
                    >
                      Edit
                    </Button>
                  ) : null}
                  {editable && canHaveNewVersion(source) ? (
                    source.type === "file" ? (
                      <NewFileVersion
                        source={source}
                        onDone={(text) => setMessage({ kind: "success", text })}
                        onError={(text) => setMessage({ kind: "error", text })}
                      />
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={() => setPending({ action: "recrawl", source })}
                      >
                        Read website again
                      </Button>
                    )
                  ) : null}
                  {canEdit && !busy ? (
                    <Button
                      variant="danger"
                      onClick={() => setPending({ action: "delete", source })}
                    >
                      Delete
                    </Button>
                  ) : null}
                </span>
              </div>

              <p className="text-xs break-all text-slate-600">
                {source.url ? (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-700 underline"
                  >
                    {source.url}
                  </a>
                ) : (
                  [source.file_name, formatBytes(source.size_bytes)].filter(Boolean).join(" · ")
                )}
              </p>
              <p className="text-xs text-slate-600">
                Version {source.version}
                {source.active_version !== null && source.active_version !== source.version
                  ? ` (the chatbot still answers from version ${source.active_version} until this one is ready)`
                  : ""}
                {source.chunk_count !== null ? ` · ${source.chunk_count} pieces` : ""}
              </p>
              <p className="text-xs text-slate-600">{sourceAcknowledgement(source)}</p>
              <PageProgress source={source} />
              {source.status === "failed" && source.status_detail ? (
                <p className="text-sm text-red-700">Why it failed: {source.status_detail}</p>
              ) : null}
              {source.status === "rejected" && source.rejected_reason ? (
                <p className="text-sm text-slate-700">Rejected because: {source.rejected_reason}</p>
              ) : null}

              {editing === source.id ? (
                <EditSourceForm source={source} onDone={() => setEditing(null)} />
              ) : null}
            </li>
          );
        })}
      </ul>

      {previewing ? (
        <SourcePreview source={previewing} onClose={() => setPreviewing(null)} />
      ) : null}

      {historyOf ? (
        <SourceHistory
          source={historyOf}
          canEdit={canEdit}
          onRestored={(text) => setMessage({ kind: "success", text })}
          onClose={() => setHistoryOf(null)}
        />
      ) : null}

      {pending ? (
        <ConfirmDialog
          title={
            pending.action === "reject"
              ? `Reject "${pending.source.name}"?`
              : pending.action === "delete"
                ? `Delete "${pending.source.name}"?`
                : `Read "${pending.source.name}" again?`
          }
          confirmLabel={
            pending.action === "reject"
              ? "Reject"
              : pending.action === "delete"
                ? "Delete source"
                : "Read again"
          }
          danger={pending.action !== "recrawl"}
          busy={reject.isPending || remove.isPending || newVersion.isPending}
          confirmDisabled={pending.action === "reject" && !reason.trim()}
          extra={
            pending.action === "reject" ? (
              <TextField
                label="Reason (shown in the list)"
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
              The chatbot <strong>stops using it</strong> and its content is removed. This cannot be
              undone.
            </p>
          ) : (
            <p>
              The website is crawled again as version {pending.source.version + 1}, after an owner
              or admin approves it. The current version keeps answering until then.
            </p>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

/**
 * Fast-first progress (decision 0015): "12 of 25 pages ready" with a bar while partly ready,
 * and the pages that could not be read (partly ready or ready). Nothing for DOCX files,
 * learned answers, or before the worker reports pages.
 */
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
        <p className="text-sm text-amber-800">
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
      await newVersion.mutateAsync({ id: source.id, file });
      onDone(`New version ${source.version + 1} of "${source.name}" is waiting for review.`);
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
      <Button
        variant="secondary"
        disabled={newVersion.isPending}
        onClick={() => input.current?.click()}
      >
        {newVersion.isPending ? "Uploading…" : "Upload new version"}
      </Button>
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
