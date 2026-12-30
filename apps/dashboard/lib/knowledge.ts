"use client";

/**
 * Knowledge sources (F03, backend B13): websites and documents the chatbot answers from.
 *
 * Lifecycle: pending -> (approve) approved -> ingesting -> partially_ready -> ready | failed;
 *            pending -> (reject) rejected; any -> deleting -> deleted (restorable for 30
 *            days, decision 0034) -> removed for good.
 * New version: partially_ready | ready | failed | rejected -> pending (version + 1).
 *
 * Fast-first (decision 0015): partially_ready means some pages are searchable already while
 * the rest is still being read (pages_ready of pages_total). It always ends with ready.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  PAGE_SIZE,
  api,
  type Actor,
  type KnowledgeSource,
  type KnowledgeSourceStatus,
  type KnowledgeSourceType,
  type SourceRequest,
} from "./api";
import { ApiError, unwrap } from "./errors";
import { formatDate, formatDay } from "./format";
import { NOTIFICATIONS_KEY } from "./notifications";
import { roleLabel } from "./team";
import { putToStorage } from "./upload";

export const SOURCES_KEY = ["knowledge-sources"] as const;

/** While a source is in one of these, the list refreshes itself. */
export const MOVING_STATUSES: readonly KnowledgeSourceStatus[] = [
  "approved",
  "ingesting",
  "partially_ready",
  "deleting",
];
export const REFRESH_EVERY_MS = 5000;

export const DOCUMENT_TYPES = {
  "application/pdf": "PDF",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "Word (DOCX)",
  // Tables and pictures (backend decision 0041)
  "text/csv": "CSV",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "Excel (XLSX)",
  "image/png": "Picture (PNG)",
  "image/jpeg": "Picture (JPG)",
  "image/webp": "Picture (WebP)",
} as const;
export type DocumentType = keyof typeof DOCUMENT_TYPES;

/** What the file picker offers: the types and their extensions (a .csv often has no type). */
export const DOCUMENT_ACCEPT = [
  ...Object.keys(DOCUMENT_TYPES),
  ".pdf",
  ".docx",
  ".csv",
  ".xlsx",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
].join(",");

const BY_EXTENSION: Record<string, DocumentType> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  csv: "text/csv",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export const PICTURE_TYPES: readonly string[] = ["image/png", "image/jpeg", "image/webp"];
export const MAX_PICTURE_BYTES = 10 * 1024 * 1024;

/** The file's type as the backend knows it: its own type, or else from its name (browsers
 *  give a .csv "" or "application/vnd.ms-excel"). null = not a knowledge file. */
export function documentType(file: File): DocumentType | null {
  if (file.type in DOCUMENT_TYPES) return file.type as DocumentType;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return BY_EXTENSION[extension] ?? null;
}

export function isMoving(source: KnowledgeSource): boolean {
  return MOVING_STATUSES.includes(source.status);
}

/** Statuses that allow a new version (the backend gives 409 for the others). */
const NEW_VERSION_STATUSES: readonly KnowledgeSourceStatus[] = [
  "partially_ready",
  "ready",
  "failed",
  "rejected",
];

export function canHaveNewVersion(source: KnowledgeSource): boolean {
  return (
    source.type !== "learned_answer" &&
    NEW_VERSION_STATUSES.includes(source.status) &&
    waitingRequest(source) === null // one change at a time (decision 0027)
  );
}

/**
 * Page progress for the list, or null when there is nothing to show
 * (DOCX files and learned answers have no pages; counters are null until the worker reports).
 */
export function pageProgress(source: KnowledgeSource): {
  ready: number;
  total: number;
  failed: number;
} | null {
  if (source.pages_total === null || source.pages_total === 0) return null;
  return {
    ready: source.pages_ready ?? 0,
    total: source.pages_total,
    failed: source.pages_failed ?? 0,
  };
}

/** "1 page" / "12 pages". */
export function pagesText(count: number): string {
  return `${count} ${count === 1 ? "page" : "pages"}`;
}

export type SourceFilters = {
  page: number;
  status?: KnowledgeSourceStatus;
  type?: KnowledgeSourceType;
  /** Words in the name, address or file name (backend decision 0038) */
  search?: string;
};

export function useSources({ page, status, type, search }: SourceFilters) {
  const words = search?.trim() || undefined;
  return useQuery({
    queryKey: [...SOURCES_KEY, { page, status, type, search: words }],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/knowledge-sources", {
          params: { query: { page, page_size: PAGE_SIZE, status, type, search: words } },
        }),
      ),
    placeholderData: keepPreviousData,
    // Watch the status: refresh every 5 s while something is being processed, else stop
    refetchInterval: (query) => (query.state.data?.items.some(isMoving) ? REFRESH_EVERY_MS : false),
  });
}

/** How many sources have this status (all sources without one): home page, Knowledge tabs. */
export function useSourceCount(status: KnowledgeSourceStatus | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...SOURCES_KEY, "count", status ?? "all"],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/knowledge-sources", {
          params: { query: { status, page: 1, page_size: 1 } },
        }),
      ).total,
    enabled,
  });
}

/** A message for the user if the file cannot be a knowledge document, otherwise null. */
export function checkDocumentFile(file: File): string | null {
  const type = documentType(file);
  if (type === null) return "Choose a PDF, Word, Excel or CSV file, or a picture (PNG, JPG, WebP).";
  if (file.size === 0) return "This file is empty.";
  if (PICTURE_TYPES.includes(type) && file.size > MAX_PICTURE_BYTES)
    return "Pictures can be at most 10 MB.";
  return null; // the other size limits are checked by the backend (its message is shown)
}

/** Upload a document to file storage; returns the object_key for the backend. */
export async function uploadDocument(file: File): Promise<string> {
  const problem = checkDocumentFile(file);
  if (problem) throw new ApiError(400, "validation_error", problem);

  const contentType = documentType(file) as DocumentType;
  const link = unwrap(
    await api.POST("/v1/knowledge-sources/upload-url", {
      body: { file_name: file.name, content_type: contentType, size_bytes: file.size },
    }),
  );
  await putToStorage(link.upload_url, file, contentType);
  return link.object_key;
}

function useRefreshSources() {
  const queryClient = useQueryClient();
  // The bell counts waiting sources and requests too: refresh it at once
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: SOURCES_KEY }),
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
    ]);
}

export type NewSource =
  { type: "url"; name: string; url: string } | { type: "file"; name: string; file: File };

export function useAddSource() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async (source: NewSource) => {
      const body =
        source.type === "url"
          ? { type: "url" as const, name: source.name, url: source.url }
          : {
              type: "file" as const,
              name: source.name,
              object_key: await uploadDocument(source.file),
            };
      return unwrap(await api.POST("/v1/knowledge-sources", { body }));
    },
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

export function useApproveSource() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await api.POST("/v1/knowledge-sources/{id}/approve", { params: { path: { id } } })),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

export function useRejectSource() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      unwrap(
        await api.POST("/v1/knowledge-sources/{id}/reject", {
          params: { path: { id } },
          body: { reason },
        }),
      ),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

/** Files: upload the new file. Websites: crawl again (no file). Back to pending. */
export function useNewVersion() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file?: File }) => {
      const body = file ? { object_key: await uploadDocument(file) } : {};
      return unwrap(
        await api.POST("/v1/knowledge-sources/{id}/new-version", {
          params: { path: { id } },
          body,
        }),
      );
    },
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

export function useUpdateSource() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async ({ id, ...change }: { id: string; name?: string; url?: string }) =>
      unwrap(
        await api.PATCH("/v1/knowledge-sources/{id}", { params: { path: { id } }, body: change }),
      ),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

// ---------------------------------------------------------------------
// Versions: acknowledgement and history (backend decision 0026)
// ---------------------------------------------------------------------

/** "Aarti (Knowledge editor)": the name and the role they had at that moment. */
export function actorText(actor: Actor | null | undefined): string | null {
  if (!actor?.name) return null;
  return actor.role ? `${actor.name} (${roleLabel(actor.role)})` : actor.name;
}

type Acknowledged = {
  added_by: Actor | null;
  added_at: string | null;
  review: "approved" | "rejected" | null;
  reviewed_by: Actor | null;
  reviewed_at: string | null;
};

/**
 * "Added 22 Dec 2026, 11:32 by Aarti (Knowledge editor) · Approved 22 Dec 2026, 11:40 by
 * Aarti Goyal (Owner)". Parts that are not known are left out.
 */
export function acknowledgementText(item: Acknowledged): string {
  const parts: string[] = [];
  const adder = actorText(item.added_by);
  if (item.added_at) parts.push(`Added ${formatDate(item.added_at)}${adder ? ` by ${adder}` : ""}`);
  if (item.review) {
    const verb = item.review === "approved" ? "Approved" : "Rejected";
    const when = item.reviewed_at ? ` ${formatDate(item.reviewed_at)}` : "";
    const reviewer = actorText(item.reviewed_by);
    parts.push(`${verb}${when}${reviewer ? ` by ${reviewer}` : ""}`);
  }
  return parts.join(" · ");
}

/**
 * The newest version's acknowledgement for the list. Sources from before version records
 * have null fields: then the older created_by / approved_by are shown (no role known).
 */
export function sourceAcknowledgement(source: KnowledgeSource): string {
  if (source.version_added_at) {
    return acknowledgementText({
      added_by: source.version_added_by,
      added_at: source.version_added_at,
      review: source.version_review,
      reviewed_by: source.version_reviewed_by,
      reviewed_at: source.version_reviewed_at,
    });
  }
  const parts = [
    `Added ${formatDate(source.created_at)}${source.created_by ? ` by ${source.created_by.name}` : ""}`,
  ];
  if (source.approved_by) {
    parts.push(
      `Approved${source.approved_at ? ` ${formatDate(source.approved_at)}` : ""} by ${source.approved_by.name}`,
    );
  }
  return parts.join(" · ");
}

/**
 * The list's short "Added · approved" cell (mockup): who added the newest version, and who
 * approved or rejected it ("Approved by Aarti Goyal (Owner)"). The full text with dates is
 * sourceAcknowledgement (shown on hover and in History).
 */
export function sourceAddedLines(source: KnowledgeSource): {
  added: string | null;
  reviewed: string | null;
} {
  if (source.version_added_at) {
    // "Approved by Aarti Goyal (Owner)": the role in brackets, as it was then (Aarti)
    const reviewer = actorText(source.version_reviewed_by);
    const verb = source.version_review === "rejected" ? "Rejected" : "Approved";
    return {
      added: actorText(source.version_added_by),
      reviewed: source.version_review ? `${verb}${reviewer ? ` by ${reviewer}` : ""}` : null,
    };
  }
  return {
    added: source.created_by?.name ?? null,
    reviewed: source.approved_by ? `Approved by ${source.approved_by.name}` : null,
  };
}

/** Websites and documents have versions; learned answers do not. Deleted ones keep theirs. */
export function hasHistory(source: KnowledgeSource): boolean {
  return source.type !== "learned_answer" && source.status !== "deleting";
}

/** "Make live" can be asked in the same statuses as a new version, with no request waiting. */
export const canAskRestore = canHaveNewVersion;

/** Gone or going: no more actions (history stays readable). */
export function isRemoved(source: KnowledgeSource): boolean {
  return source.status === "deleting" || source.status === "deleted";
}

export const versionsKey = (id: string) => [...SOURCES_KEY, id, "versions"] as const;

export function useSourceVersions(id: string, page: number) {
  return useQuery({
    queryKey: [...versionsKey(id), page],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/knowledge-sources/{id}/versions", {
          params: { path: { id }, query: { page, page_size: PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

/**
 * Ask for a change that an owner or admin must approve, with the reason (decision 0027):
 * delete the source, make an older version live again, or restore a deleted source (0034).
 */
export function useAskChange() {
  const refresh = useRefreshSources(); // also refreshes the history (its key starts the same)
  return useMutation({
    mutationFn: async ({
      id,
      ...body
    }: {
      id: string;
      kind: "delete" | "restore" | "undelete";
      version?: number;
      reason: string;
    }) =>
      unwrap(
        await api.POST("/v1/knowledge-sources/{id}/requests", { params: { path: { id } }, body }),
      ),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

/** Approve (owner, admin): the deletion or the re-reading of the older version starts. */
export function useApproveRequest() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async ({ id, requestId }: { id: string; requestId: string }) =>
      unwrap(
        await api.POST("/v1/knowledge-sources/{id}/requests/{request_id}/approve", {
          params: { path: { id, request_id: requestId } },
        }),
      ),
    onSettled: refresh,
  });
}

/** Reject with a reason (owner, admin): nothing changes. */
export function useRejectRequest() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async ({
      id,
      requestId,
      reason,
    }: {
      id: string;
      requestId: string;
      reason: string;
    }) =>
      unwrap(
        await api.POST("/v1/knowledge-sources/{id}/requests/{request_id}/reject", {
          params: { path: { id, request_id: requestId } },
          body: { reason },
        }),
      ),
    onSettled: refresh,
  });
}

/** The waiting request of a source, if any (one at a time). */
export function waitingRequest(source: KnowledgeSource): SourceRequest | null {
  return source.last_request?.state === "pending" ? source.last_request : null;
}

/** What a request asks for, in words: "delete this source" / "make version 1 live again". */
export function requestWhat(item: SourceRequest): string {
  if (item.kind === "delete") return "delete this source";
  if (item.kind === "undelete") return "restore this deleted source";
  return `make version ${item.version} live again`;
}

/** Restoring a deleted source (decision 0034): allowed now, by the backend's rule. */
export function canRestore(source: KnowledgeSource): boolean {
  return source.status === "deleted" && source.can_restore && !waitingRequest(source);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The line under a deleted source (decision 0034): until when it can be restored, or when it
 * is removed for good. null for sources that are not deleted.
 */
export function restoreText(source: KnowledgeSource, now: Date = new Date()): string | null {
  if (source.status === "deleting") {
    return "Being deleted: the chatbot no longer uses it. Once this is done it can be restored for 30 days.";
  }
  if (source.status !== "deleted") return null;
  if (source.can_restore && source.removed_after) {
    const days = Math.max(
      1,
      Math.ceil((Date.parse(source.removed_after) - now.getTime()) / DAY_MS),
    );
    return `Can be restored until ${formatDay(source.removed_after)} (${days} ${
      days === 1 ? "day" : "days"
    } left). After that it is removed permanently.`;
  }
  return source.removed_after
    ? `Cannot be restored. It is removed permanently on ${formatDay(source.removed_after)}.`
    : "Cannot be restored (deleted before restoring was possible).";
}

/**
 * One line about the source's latest request, for the list (null if nothing to say):
 * waiting, deleted (why and by whom), rejected (why), or an older version made live again.
 */
export function requestText(source: KnowledgeSource): string | null {
  const item = source.last_request;
  if (!item) return null;
  const asker = actorText(item.requested_by);
  const asked = `${asker ? `${asker} asked` : "Asked"} ${formatDate(item.requested_at)} to ${requestWhat(item)}: "${item.reason}"`;
  const decider = actorText(item.decided_by);
  const when = item.decided_at ? ` ${formatDate(item.decided_at)}` : "";
  if (item.state === "pending") return `Waiting for approval · ${asked}`;
  if (item.state === "rejected") {
    const why = item.decision_note ? `: "${item.decision_note}"` : "";
    return `Request rejected${when}${decider ? ` by ${decider}` : ""}${why} · ${asked}`;
  }
  if (item.kind === "delete") {
    return `Deleted · ${asked} · Approved${when}${decider ? ` by ${decider}` : ""}`;
  }
  if (item.kind === "undelete") {
    return `Restored · ${asked} · Approved${when}${decider ? ` by ${decider}` : ""}`;
  }
  return `Version ${item.version} made live again · ${asked} · Approved${when}${decider ? ` by ${decider}` : ""}`;
}
