"use client";

/**
 * "History" of a knowledge source (backend decision 0026): every version, who added it and who
 * approved or rejected it (with the role they had then), and when. Each version can be
 * previewed. Editors can use an older version again: that makes a NEW version which an owner or
 * admin must approve before the chatbot uses it.
 */
import { useEffect, useId, useRef, useState } from "react";

import { Pagination } from "@/components/Pagination";
import { PAGE_SIZE, type KnowledgeSource, type SourceVersion } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import {
  acknowledgementText,
  canRestore,
  useRestoreVersion,
  useSourceVersions,
} from "@/lib/knowledge";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage, Spinner } from "../ui";
import { SourcePreview } from "./SourcePreview";

const BADGE = "ml-2 rounded-full px-2 py-0.5 text-xs font-medium";

export function SourceHistory({
  source,
  canEdit,
  onRestored,
  onClose,
}: {
  source: KnowledgeSource;
  canEdit: boolean;
  onRestored: (text: string) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(1);
  const [previewing, setPreviewing] = useState<number | null>(null);
  const [restoring, setRestoring] = useState<SourceVersion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const versions = useSourceVersions(source.id, page);
  const restore = useRestoreVersion();
  const restorable = canEdit && canRestore(source);
  // Escape closes only the top window (preview or confirm box first)
  const childOpen = previewing !== null || restoring !== null;
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (childOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [childOpen]);

  async function confirmRestore() {
    if (!restoring) return;
    setError(null);
    try {
      const saved = await restore.mutateAsync({ id: source.id, version: restoring.version });
      onRestored(
        `Version ${restoring.version} of "${source.name}" was copied as version ${saved.version}. ` +
          "It is waiting for an owner or admin to approve it.",
      );
      setRestoring(null);
      onClose();
    } catch (caught) {
      setError(
        errorMessage(caught, {
          conflict:
            "This version cannot be used again right now (the source changed, is being processed, or its file is no longer stored).",
        }),
      );
      setRestoring(null);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col gap-4 rounded-lg bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-lg font-semibold break-all">
              History of {source.name}
            </h2>
            <p className="text-sm text-slate-600">
              Every version is kept with who added and approved it, and their role at that moment.
              {restorable
                ? " Using an older version again makes a new version that must be approved."
                : ""}
            </p>
          </div>
          <Button ref={closeRef} variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
          {error ? <FormMessage kind="error">{error}</FormMessage> : null}
          {versions.isPending ? <Spinner /> : null}
          {versions.isError ? (
            <FormMessage kind="error">{errorMessage(versions.error)}</FormMessage>
          ) : null}
          {versions.data ? (
            <>
              <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200">
                {versions.data.items.map((item) => (
                  <li
                    key={item.version}
                    aria-label={`Version ${item.version}`}
                    className="flex flex-wrap items-start gap-3 p-3"
                  >
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-medium">
                        Version {item.version}
                        {item.is_active ? (
                          <span className={`${BADGE} bg-green-100 text-green-800`}>In use</span>
                        ) : null}
                        {item.is_newest && !item.is_active ? (
                          <span className={`${BADGE} bg-slate-100 text-slate-700`}>Newest</span>
                        ) : null}
                      </p>
                      <p className="text-xs break-all text-slate-600">
                        {item.url ??
                          [item.file_name, formatBytes(item.size_bytes)]
                            .filter(Boolean)
                            .join(" · ")}
                      </p>
                      {item.restored_from !== null ? (
                        <p className="text-xs text-slate-600">
                          Copied from version {item.restored_from}
                        </p>
                      ) : null}
                      <p className="text-xs text-slate-600">{acknowledgementText(item)}</p>
                      {item.review === "rejected" && item.rejected_reason ? (
                        <p className="text-xs text-slate-700">
                          Rejected because: {item.rejected_reason}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" onClick={() => setPreviewing(item.version)}>
                        Preview
                      </Button>
                      {restorable && !item.is_newest ? (
                        <Button variant="secondary" onClick={() => setRestoring(item)}>
                          Use this version
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={versions.data.total}
                onChange={setPage}
              />
            </>
          ) : null}
        </div>
      </div>

      {previewing !== null ? (
        <SourcePreview source={source} version={previewing} onClose={() => setPreviewing(null)} />
      ) : null}

      {restoring ? (
        <ConfirmDialog
          title={`Use version ${restoring.version} again?`}
          confirmLabel="Use this version"
          busy={restore.isPending}
          onConfirm={() => void confirmRestore()}
          onCancel={() => setRestoring(null)}
        >
          <p>
            This makes <strong>version {source.version + 1}</strong> from version{" "}
            {restoring.version}. An owner or admin must approve it before the chatbot uses it; until
            then the chatbot keeps answering from the version it uses now.
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
