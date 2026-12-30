"use client";

/**
 * Chat history (chat-service, contract docs/openapi/chat.yaml): every conversation visitors
 * had with the chatbot, and for each answer the sources it came from. Only owners and agents
 * (agents need it for handoffs); visitors never see the sources. Personal details appear
 * masked (<PERSON_1>), as stored. The same login token as core works here (decision 0023).
 */
import { CHAT_PROXY_PREFIX, createChatClient, type ChatSchemas } from "@nexora/api";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { PAGE_SIZE } from "./api";
import { unwrap } from "./errors";
import { authFetch } from "./session";

// In the browser: this app's own address + /api/chat (Next.js forwards it to chat-service)
const baseUrl =
  typeof window === "undefined"
    ? CHAT_PROXY_PREFIX
    : `${window.location.origin}${CHAT_PROXY_PREFIX}`;

export const chatApi = createChatClient(baseUrl, authFetch);

export type Conversation = ChatSchemas["Conversation"];
export type ConversationStatus = ChatSchemas["ConversationStatus"];
export type ChatMessage = ChatSchemas["Message"];
export type MessageSource = ChatSchemas["Source"];
export type MessageImage = ChatSchemas["MessageImage"];
export type Channel = Conversation["channel"];

/** Messages per page when one conversation is open (the backend allows up to 100). */
export const MESSAGES_PAGE_SIZE = 100;

export const CONVERSATIONS_KEY = ["conversations"] as const;

export const STATUS_LABELS: Record<ConversationStatus, string> = {
  active: "Active",
  handed_off: "Handed off",
  closed: "Resolved",
};

export const CHANNEL_LABELS: Record<Channel, string> = {
  widget: "Website chat",
  api: "Company's server (API)",
};

export const ROLE_LABELS: Record<ChatMessage["role"], string> = {
  user: "Visitor",
  assistant: "Assistant",
  agent: "Handoff specialist",
  system: "System",
};

/** The chips above the list, as in the mockup (decision 0015); "unanswered" uses backend 0037. */
export const VIEWS = {
  all: "All",
  unanswered: "Unanswered",
  handed_off: "Handed off",
  closed: "Resolved",
} as const;
export type ConversationView = keyof typeof VIEWS;

/** The list's filters; dates as the date inputs give them ("2026-12-21"), "" = not set. */
export type ConversationFilter = {
  view: ConversationView;
  fromDate: string;
  toDate: string;
  /** Words in a question or answer (backend decision 0038); "" = no search */
  search: string;
};

export const NO_FILTER: ConversationFilter = { view: "all", fromDate: "", toDate: "", search: "" };

/**
 * The API's query: "from" is the start of the first day and "to" the start of the day after
 * the last one (local time), so both days are included.
 */
export function toQuery(filter: ConversationFilter, page: number) {
  const query: {
    page: number;
    page_size: number;
    status?: ConversationStatus;
    unanswered?: boolean;
    from?: string;
    to?: string;
    search?: string;
  } = { page, page_size: PAGE_SIZE };
  if (filter.search.trim()) query.search = filter.search.trim();
  if (filter.view === "unanswered") query.unanswered = true;
  else if (filter.view !== "all") query.status = filter.view;
  if (filter.fromDate) query.from = startOfDay(filter.fromDate).toISOString();
  if (filter.toDate) {
    const dayAfter = startOfDay(filter.toDate);
    dayAfter.setDate(dayAfter.getDate() + 1);
    query.to = dayAfter.toISOString();
  }
  return query;
}

function startOfDay(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function useConversations(filter: ConversationFilter, page: number) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, "list", filter, page],
    queryFn: async () =>
      unwrap(
        await chatApi.GET("/v1/chat/conversations", {
          params: { query: toQuery(filter, page) },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useConversation(id: string | null) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, "one", id],
    queryFn: async () =>
      unwrap(await chatApi.GET("/v1/chat/conversations/{id}", { params: { path: { id: id! } } })),
    enabled: id !== null,
  });
}

/** One conversation's messages, oldest first, with the sources of each answer. */
export function useMessages(id: string | null, page: number) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, "messages", id, page],
    queryFn: async () =>
      unwrap(
        await chatApi.GET("/v1/chat/conversations/{id}/messages", {
          params: { path: { id: id! }, query: { page, page_size: MESSAGES_PAGE_SIZE } },
        }),
      ),
    enabled: id !== null,
    placeholderData: keepPreviousData,
  });
}

/** A short-lived link (1 hour) to a picture shown with an answer (backend decision 0041). */
export function useImageLink(conversationId: string, sourceId: string) {
  return useQuery({
    queryKey: [...CONVERSATIONS_KEY, "image", conversationId, sourceId],
    queryFn: async () =>
      unwrap(
        await chatApi.GET("/v1/chat/conversations/{id}/images/{source_id}", {
          params: { path: { id: conversationId, source_id: sourceId } },
        }),
      ),
    staleTime: 50 * 60 * 1000, // asked again before the link stops working
    retry: false,
  });
}

/** "Returns policy · page 3" */
export function sourceLabel(source: MessageSource): string {
  return source.page ? `${source.title} · page ${source.page}` : source.title;
}
