/**
 * One conversation, oldest message first (decision 0015): visitor on the left, assistant and
 * specialists on the right. Under each answer the sources as chips (document or web page,
 * page number, link). An answer the assistant could not give is marked "Unanswered" and gets
 * the actions the page passes in ("Write an answer", backend 0037). Only owners and handoff
 * specialists see this page; visitors never get the sources.
 */
import type { ReactNode } from "react";

import {
  ROLE_LABELS,
  sourceLabel,
  useImageLink,
  type ChatMessage,
  type MessageImage,
  type MessageSource,
} from "@/lib/conversations";
import { formatDate } from "@/lib/format";

const BUBBLE_LOOKS: Record<ChatMessage["role"], string> = {
  user: "self-start bg-nx-page text-nx-ink dark:bg-[#0d222a] dark:text-[#e6f0f3]",
  assistant: "self-end bg-nx-tint text-nx-ink dark:bg-[#16424d] dark:text-[#e6f0f3]",
  agent: "self-end bg-green-50 text-nx-ink dark:bg-green-950 dark:text-[#e6f0f3]",
  system: "self-center bg-transparent text-nx-muted italic",
};

type Props = {
  messages: ChatMessage[];
  /** Shown under an answer the assistant could not give (backend 0037) */
  renderUnanswered?: (message: ChatMessage) => ReactNode;
};

export function MessageThread({ messages, renderUnanswered }: Props) {
  if (messages.length === 0) {
    return <p className="text-sm text-nx-muted">No messages in this conversation.</p>;
  }
  return (
    <ol aria-label="Messages" className="flex flex-col gap-3">
      {messages.map((message) => (
        <li
          key={message.id}
          aria-label={ROLE_LABELS[message.role]}
          className={`flex max-w-[85%] flex-col gap-1.5 rounded-2xl px-4 py-3 ${BUBBLE_LOOKS[message.role]} ${
            message.unanswered ? "ring-1 ring-amber-300" : ""
          }`}
        >
          <p className="flex flex-wrap items-center gap-2 text-xs font-medium text-nx-muted dark:text-[#9fc0c8]">
            {ROLE_LABELS[message.role]}
            {message.agent ? ` · ${message.agent.name}` : ""} · {formatDate(message.created_at)}
            {message.input_type === "voice" ? " · voice note" : ""}
            {message.unanswered ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                Unanswered
              </span>
            ) : null}
          </p>
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
          {(message.images ?? []).length > 0 ? (
            <ul aria-label="Pictures" className="flex flex-wrap gap-2">
              {(message.images ?? []).map((image) => (
                <li key={image.knowledge_source_id}>
                  <Picture conversationId={message.conversation_id} image={image} />
                </li>
              ))}
            </ul>
          ) : null}
          {message.role === "assistant" && !message.unanswered ? (
            <Sources sources={message.sources} />
          ) : null}
          {message.unanswered && renderUnanswered ? (
            <div className="mt-1">{renderUnanswered(message)}</div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** A picture the assistant showed the visitor (backend decision 0041); click: full size. */
function Picture({ conversationId, image }: { conversationId: string; image: MessageImage }) {
  const link = useImageLink(conversationId, image.knowledge_source_id);
  if (link.isError) {
    return <p className="text-xs text-nx-muted">{image.name}: the picture could not be loaded.</p>;
  }
  if (!link.data) {
    return (
      <div
        role="status"
        aria-label={`Loading ${image.name}`}
        className="h-28 w-40 animate-pulse rounded-lg bg-nx-page"
      />
    );
  }
  return (
    <figure className="flex flex-col gap-1">
      <a
        href={link.data.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${image.name}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage link */}
        <img
          src={link.data.url}
          alt={image.name}
          className="max-h-48 max-w-64 rounded-lg border border-nx-field object-contain"
        />
      </a>
      <figcaption className="text-xs text-nx-muted">{image.name}</figcaption>
    </figure>
  );
}

function Sources({ sources }: { sources: MessageSource[] }) {
  if (sources.length === 0) {
    return <p className="text-xs text-nx-muted">No sources (small talk).</p>;
  }
  const chip =
    "inline-flex rounded-full border border-nx-field bg-white px-2.5 py-0.5 text-xs dark:border-[#2a4b55] dark:bg-nx-navy";
  return (
    <ul aria-label="Sources" className="flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <li key={`${source.knowledge_source_id}-${source.page ?? ""}-${source.url ?? ""}`}>
          {isWebLink(source.url) ? (
            <a
              href={source.url!}
              target="_blank"
              rel="noopener noreferrer"
              className={`${chip} text-nx-teal hover:underline dark:text-nx-cyan`}
            >
              {sourceLabel(source)}
            </a>
          ) : (
            <span className={`${chip} text-nx-ink dark:text-[#e6f0f3]`}>{sourceLabel(source)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Only http(s) addresses become links (never "javascript:" or other schemes). */
function isWebLink(url: string | null): boolean {
  return url !== null && /^https?:\/\//i.test(url);
}
