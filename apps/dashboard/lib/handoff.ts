"use client";

/**
 * The Handoff inbox (backend decision 0035): chats the assistant handed over to a person.
 * Tickets come from core (/v1/tickets), the conversation itself from chat-service. Both are
 * asked again every 5 seconds while the inbox is open; the conversation asks only for the
 * messages after the last one it has (?after=).
 *
 * Who sees what (the backend checks the same): Handoff specialists see the chats of their
 * query types and those assigned to them; owners and admins see all. Owners and specialists
 * read the conversation; admins see the ticket only (they may not read chats).
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PAGE_SIZE, api, type CoreTicket, type TicketReason, type TicketStatus } from "./api";
import { chatApi, type ChatMessage } from "./conversations";
import { ApiError, errorMessage, unwrap } from "./errors";

export const TICKETS_KEY = ["tickets"] as const;
export const INBOX_EVERY_MS = 5_000;

export const REASON_LABELS: Record<TicketReason, string> = {
  no_good_answer: "Not in the knowledge",
  user_requested: "Asked for a person",
  sensitive_topic: "Sensitive topic",
  repeated_failures: "Several failed answers",
};

export const STATUS_TABS: { status: TicketStatus; label: string; empty: string }[] = [
  { status: "open", label: "Waiting", empty: "No chat is waiting for someone. Nice." },
  { status: "assigned", label: "In progress", empty: "Nobody is answering a chat right now." },
  { status: "resolved", label: "Resolved", empty: "No resolved chats yet." },
];

export type InboxFilter = { status: TicketStatus; queryTypeId: string; mine: boolean };

export function useTickets(filter: InboxFilter, page: number) {
  return useQuery({
    queryKey: [...TICKETS_KEY, "list", filter, page],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/tickets", {
          params: {
            query: {
              page,
              page_size: PAGE_SIZE,
              status: filter.status,
              ...(filter.queryTypeId ? { query_type_id: filter.queryTypeId } : {}),
              ...(filter.mine ? { mine: true } : {}),
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: INBOX_EVERY_MS,
  });
}

/** How many handed-over chats are open, for everyone (home page card, mockup). */
export function useOpenTicketCount(enabled: boolean) {
  return useQuery({
    queryKey: [...TICKETS_KEY, "open-count"],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/tickets", {
          params: { query: { status: "open", page: 1, page_size: 1 } },
        }),
      ).total,
    enabled,
    refetchInterval: 30_000,
  });
}

/** How many chats wait for someone in my query types (the menu's badge). */
export function useWaitingCount(enabled: boolean) {
  return useQuery({
    queryKey: [...TICKETS_KEY, "waiting-count"],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/tickets", {
          params: { query: { status: "open", mine: true, page: 1, page_size: 1 } },
        }),
      ).total,
    enabled,
    refetchInterval: 30_000,
  });
}

export function useTicket(id: string | null) {
  return useQuery({
    queryKey: [...TICKETS_KEY, "one", id],
    queryFn: async () =>
      unwrap(await api.GET("/v1/tickets/{id}", { params: { path: { id: id! } } })),
    enabled: id !== null,
    refetchInterval: INBOX_EVERY_MS,
  });
}

/** The conversation, kept up to date: first everything, then only newer messages. */
export function useLiveMessages(conversationId: string | null, enabled: boolean) {
  const queryClient = useQueryClient();
  const key = [...TICKETS_KEY, "messages", conversationId];
  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<ChatMessage[]> => {
      const known = queryClient.getQueryData<ChatMessage[]>(key) ?? [];
      const last = known.at(-1)?.created_at;
      const page = unwrap(
        await chatApi.GET("/v1/chat/conversations/{id}/messages", {
          params: {
            path: { id: conversationId! },
            query: { page: 1, page_size: 100, ...(last ? { after: last } : {}) },
          },
        }),
      );
      return mergeMessages(known, page.items);
    },
    enabled: enabled && conversationId !== null,
    refetchInterval: INBOX_EVERY_MS,
  });
}

/** Older messages first, each once (a poll can repeat one written in the same instant). */
export function mergeMessages(known: ChatMessage[], newer: ChatMessage[]): ChatMessage[] {
  const seen = new Set(known.map((message) => message.id));
  return [...known, ...newer.filter((message) => !seen.has(message.id))];
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TICKETS_KEY });
}

export function useAssign() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, assigneeId }: { id: string; assigneeId: string }) =>
      unwrap(
        await api.POST("/v1/tickets/{id}/assign", {
          params: { path: { id } },
          body: { assignee_id: assigneeId },
        }),
      ),
    onSettled: refresh,
  });
}

export function useReply() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({
      id,
      message,
      usedSuggestion,
    }: {
      id: string;
      message: string;
      usedSuggestion: boolean;
    }) =>
      unwrap(
        await api.POST("/v1/tickets/{id}/replies", {
          params: { path: { id } },
          body: { message, used_suggestion: usedSuggestion },
        }),
      ),
    onSettled: refresh,
  });
}

export function useResolve() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({
      id,
      note,
      offerAsKnowledge,
      caseSpecific,
    }: {
      id: string;
      note: string;
      offerAsKnowledge: boolean;
      caseSpecific: boolean;
    }) =>
      unwrap(
        await api.POST("/v1/tickets/{id}/resolve", {
          params: { path: { id } },
          body: {
            note: note.trim() || null,
            offer_as_knowledge: offerAsKnowledge,
            case_specific: caseSpecific,
          },
        }),
      ),
    onSettled: refresh,
  });
}

export function useReopen() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await api.POST("/v1/tickets/{id}/reopen", { params: { path: { id } }, body: {} })),
    onSettled: refresh,
  });
}

export function useChangeQueryType() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, queryTypeId }: { id: string; queryTypeId: string }) =>
      unwrap(
        await api.POST("/v1/tickets/{id}/query-type", {
          params: { path: { id } },
          body: { query_type_id: queryTypeId },
        }),
      ),
    onSettled: refresh,
  });
}

/** The backend's own words for its rules (409 resolved, 403 not yours), else the usual. */
export function inboxError(error: unknown): string {
  if (
    error instanceof ApiError &&
    (error.code === "conflict" || error.code === "permission_denied")
  )
    return error.message;
  return errorMessage(error);
}

/** "Where is my refund?" shortened for the list. */
export function preview(ticket: CoreTicket): string {
  const text = (ticket.question || ticket.summary || "").replace(/\s+/g, " ").trim();
  if (!text) return "No question recorded";
  return text.length > 120 ? `${text.slice(0, 117)}…` : text;
}
