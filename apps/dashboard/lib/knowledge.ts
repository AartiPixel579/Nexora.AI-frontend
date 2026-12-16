"use client";

/**
 * Knowledge sources (F03, backend B13): websites and documents the chatbot answers from.
 *
 * Lifecycle: pending -> (approve) approved -> ingesting -> partially_ready -> ready | failed;
 *            pending -> (reject) rejected; any -> deleting -> removed.
 * New version: partially_ready | ready | failed | rejected -> pending (version + 1).
 *
 * Fast-first (decision 0015): partially_ready means some pages are searchable already while
 * the rest is still being read (pages_ready of pages_total). It always ends with ready.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  PAGE_SIZE,
  api,
  type KnowledgeSource,
  type KnowledgeSourceStatus,
  type KnowledgeSourceType,
} from "./api";
import { ApiError, unwrap } from "./errors";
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
} as const;
export type DocumentType = keyof typeof DOCUMENT_TYPES;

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
  return source.type !== "learned_answer" && NEW_VERSION_STATUSES.includes(source.status);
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
};

export function useSources({ page, status, type }: SourceFilters) {
  return useQuery({
    queryKey: [...SOURCES_KEY, { page, status, type }],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/knowledge-sources", {
          params: { query: { page, page_size: PAGE_SIZE, status, type } },
        }),
      ),
    placeholderData: keepPreviousData,
    // Watch the status: refresh every 5 s while something is being processed, else stop
    refetchInterval: (query) => (query.state.data?.items.some(isMoving) ? REFRESH_EVERY_MS : false),
  });
}

/** How many sources have this status (for the home page). */
export function useSourceCount(status: KnowledgeSourceStatus, enabled: boolean) {
  return useQuery({
    queryKey: [...SOURCES_KEY, "count", status],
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
  if (!(file.type in DOCUMENT_TYPES)) return "Choose a PDF or Word (DOCX) document.";
  if (file.size === 0) return "This file is empty.";
  return null; // the size limit is checked by the backend (its message is shown)
}

/** Upload a document to file storage; returns the object_key for the backend. */
export async function uploadDocument(file: File): Promise<string> {
  const problem = checkDocumentFile(file);
  if (problem) throw new ApiError(400, "validation_error", problem);

  const link = unwrap(
    await api.POST("/v1/knowledge-sources/upload-url", {
      body: {
        file_name: file.name,
        content_type: file.type as DocumentType,
        size_bytes: file.size,
      },
    }),
  );
  await putToStorage(link.upload_url, file);
  return link.object_key;
}

function useRefreshSources() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: SOURCES_KEY });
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

/** Deletion happens in the background: the status becomes "deleting", then it is gone. */
export function useDeleteSource() {
  const refresh = useRefreshSources();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await api.DELETE("/v1/knowledge-sources/{id}", { params: { path: { id } } })),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}
