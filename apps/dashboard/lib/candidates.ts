"use client";

/**
 * Learned answers (F07, backend B25): agent replies offered as knowledge.
 *
 * Lifecycle: an agent resolves a ticket with "offer as knowledge" -> pending;
 *            pending -> (approve) approved: a learned_answer knowledge source is created;
 *            pending -> (reject) rejected: nothing is added.
 * Only pending candidates can be edited. The backend refuses to approve one that still
 * contains personal data (422) or has no question (409).
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PAGE_SIZE, api, type CandidateStatus, type KnowledgeCandidate } from "./api";
import { ANALYTICS_KEY } from "./analytics";
import { unwrap } from "./errors";
import { SOURCES_KEY } from "./knowledge";
import { NOTIFICATIONS_KEY } from "./notifications";

export const CANDIDATES_KEY = ["knowledge-candidates"] as const;

/** Readable names for the privacy layer's types (platform-common, B17). */
const PERSONAL_DATA_LABELS: Record<string, string> = {
  PERSON: "a person's name",
  EMAIL_ADDRESS: "an email address",
  PHONE_NUMBER: "a phone number",
  CREDIT_CARD: "a card number",
  IBAN_CODE: "an IBAN",
  IP_ADDRESS: "an IP address",
  IN_AADHAAR: "an Aadhaar number",
  IN_PAN: "a PAN",
  IN_BANK_ACCOUNT: "a bank account number",
  IN_IFSC: "an IFSC code",
  IN_UPI_ID: "a UPI ID",
};

export function personalDataLabel(type: string): string {
  return PERSONAL_DATA_LABELS[type] ?? type;
}

/** Why a pending candidate cannot be approved yet, or null if it can. */
export function approvalBlocker(candidate: KnowledgeCandidate): string | null {
  if (!candidate.question.trim()) return "Write the question first.";
  if (candidate.contains_personal_data) return "Remove the personal data first.";
  return null;
}

export type CandidateFilters = { page: number; status?: CandidateStatus };

export function useCandidates({ page, status }: CandidateFilters) {
  return useQuery({
    queryKey: [...CANDIDATES_KEY, { page, status }],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/knowledge-candidates", {
          params: { query: { page, page_size: PAGE_SIZE, status } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

/** How many candidates have this status (for the home page). */
export function useCandidateCount(status: CandidateStatus, enabled: boolean) {
  return useQuery({
    queryKey: [...CANDIDATES_KEY, "count", status],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/knowledge-candidates", {
          params: { query: { status, page: 1, page_size: 1 } },
        }),
      ).total,
    enabled,
  });
}

/** Approve and reject change the knowledge sources too, so both lists are refreshed. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CANDIDATES_KEY }),
      queryClient.invalidateQueries({ queryKey: SOURCES_KEY }),
      queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
      // unanswered questions show whether they have an answer (backend 0037)
      queryClient.invalidateQueries({ queryKey: ANALYTICS_KEY }),
    ]);
}

/** The note is optional; an empty one is not sent. */
function noteBody(note: string | undefined) {
  const text = note?.trim();
  return text ? { note: text } : {};
}

export function useUpdateCandidate() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, ...change }: { id: string; question?: string; answer?: string }) =>
      unwrap(
        await api.PATCH("/v1/knowledge-candidates/{id}", {
          params: { path: { id } },
          body: change,
        }),
      ),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

export function useApproveCandidate() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) =>
      unwrap(
        await api.POST("/v1/knowledge-candidates/{id}/approve", {
          params: { path: { id } },
          body: noteBody(note),
        }),
      ),
    onSettled: refresh,
  });
}

export function useRejectCandidate() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string }) =>
      unwrap(
        await api.POST("/v1/knowledge-candidates/{id}/reject", {
          params: { path: { id } },
          body: noteBody(note),
        }),
      ),
    onSettled: refresh,
  });
}

/** Write an answer to an unanswered question (backend 0037): it waits for review. */
export function useWriteAnswer() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (body: { question: string; answer: string }) =>
      unwrap(await api.POST("/v1/knowledge-candidates", { body })),
    onSettled: refresh,
  });
}
