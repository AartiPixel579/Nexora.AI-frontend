"use client";

/**
 * The chat a visitor sees (hosted chat page and website bubble): the company's branding,
 * the messages, and a box to ask. Answers come from the company's knowledge.
 *
 * The conversation starts with the first question; it is kept in the tab (sessionStorage),
 * so a reload keeps it. An expired conversation token simply starts a new conversation.
 *
 * A person in the chat (backend decision 0035): when the assistant hands over, or the visitor
 * presses "Talk to the team", the widget looks for new messages every 3 seconds ("Priya has
 * joined the chat.", her replies, "Priya has left the chat.") until the person has left.
 *
 * The visitor's own messages are shown as they typed them. The server saves and uses only
 * the masked text ("give me <PERSON_1> profile", decision 0009); showing that back to the
 * person who wrote it helps nobody. Their own words stay in their own tab only.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import {
  ChatError,
  LIVE_EVERY_MS,
  askForPerson,
  conversationStatus,
  imageLink,
  loadConfig,
  newerMessages,
  saved,
  sendMessage,
  startConversation,
  type ChatMessage,
  type Conversation,
  type MessageImage,
  type Source,
  type WidgetConfig,
} from "@/lib/chat";
import { isWebAddress, withLinks } from "@/lib/links";

type Props = { publishableKey: string; embedded?: boolean };

export function ChatWindow({ publishableKey, embedded = false }: Props) {
  const inputId = useId();
  const [config, setConfig] = useState<WidgetConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A person from the team has (or is about to get) this chat: look for new messages
  const [withPerson, setWithPerson] = useState(false);
  const [asking, setAsking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    loadConfig(publishableKey)
      .then((loaded) => {
        if (!active) return;
        // the visitor's conversation in this tab, if any (restored with the branding)
        const previous = saved.get(publishableKey);
        if (previous) {
          setConversation(previous.conversation);
          setMessages(previous.messages);
          setWithPerson(previous.withPerson === true);
        }
        setConfig(loaded);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        const status = caught instanceof ChatError ? caught.status : 0;
        setConfigError(
          status === 401
            ? "This chat link is not valid (the key is unknown or was revoked)."
            : status === 403
              ? "This chatbot is not allowed on this website. Ask the company to add this website to the key's allowed websites."
              : "The chat is not available right now. Please try again later.",
        );
      });
    return () => {
      active = false;
    };
  }, [publishableKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, sending]);

  // The latest messages for the poll (without restarting it on every message)
  const latest = useRef<ChatMessage[]>(messages);
  useEffect(() => {
    latest.current = messages;
  }, [messages]);

  // Keep the conversation in the tab (a reload keeps it, and keeps looking for replies)
  useEffect(() => {
    if (conversation) saved.set(publishableKey, { conversation, messages, withPerson });
  }, [publishableKey, conversation, messages, withPerson]);

  // While a person has the chat: new messages every 3 seconds; after a system message
  // ("… has left the chat.") ask whether the person is still there
  useEffect(() => {
    if (!withPerson || !conversation) return;
    let active = true;
    let busy = false;
    async function look() {
      if (busy || !conversation) return;
      busy = true;
      try {
        const after = lastServerTime(latest.current);
        if (!after) return;
        const found = await newerMessages(publishableKey, conversation, after);
        if (!active || found.length === 0) return;
        setMessages((list) => mergeMessages(list, found));
        if (found.some((message) => message.role === "system")) {
          const status = await conversationStatus(publishableKey, conversation);
          if (active && status !== "handed_off") setWithPerson(false);
        }
      } catch {
        // a missed look is fine: the next one asks again
      } finally {
        busy = false;
      }
    }
    void look();
    const timer = window.setInterval(() => void look(), LIVE_EVERY_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [withPerson, conversation, publishableKey]);

  async function ask(question: string, current: Conversation | null, retried = false) {
    const active = current ?? (await startConversation(publishableKey, config?.default_language));
    try {
      const reply = await sendMessage(publishableKey, active, question);
      return { active, reply };
    } catch (caught) {
      // The conversation token expired (24 h) or is not valid any more: start a new one once
      if (caught instanceof ChatError && caught.status === 401 && current && !retried) {
        return ask(question, null, true);
      }
      throw caught;
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await send(draft.trim());
  }

  /** Sends a question: typed, or a suggested question tapped under the welcome (0036). */
  async function send(question: string) {
    if (!question || sending) return;
    setError(null);
    setSending(true);
    const pending: ChatMessage = {
      id: pendingId(),
      role: "user",
      content: question,
      sources: [],
    };
    setMessages((list) => [...list, pending]);
    setDraft("");
    try {
      const { active, reply } = await ask(question, conversation);
      // Their own words in their own bubble, not the server's masked copy
      const own: ChatMessage = { ...reply.user, content: question };
      const added = reply.answer ? [own, reply.answer] : [own];
      setConversation(active);
      setMessages((list) =>
        mergeMessages(
          list.filter((message) => message.id !== pending.id && message.id !== own.id),
          added,
        ),
      );
      if (reply.escalated) setWithPerson(true);
    } catch (caught) {
      setMessages((list) => list.filter((message) => message.id !== pending.id));
      setDraft(question); // nothing is lost: the visitor can send it again
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not reach the chat. Check your connection.",
      );
    } finally {
      setSending(false);
    }
  }

  async function talkToTeam() {
    if (!conversation || asking) return;
    setError(null);
    setAsking(true);
    try {
      await askForPerson(publishableKey, conversation);
      setWithPerson(true); // "I'm connecting you…" and "… has joined" arrive with the next look
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not reach the team. Please try again.",
      );
    } finally {
      setAsking(false);
    }
  }

  function newChat() {
    saved.clear(publishableKey);
    setConversation(null);
    setMessages([]);
    setWithPerson(false);
    setError(null);
  }

  const canAskForPerson =
    config?.enabled_features?.human_handoff === true &&
    conversation !== null &&
    messages.length > 0 &&
    !withPerson;

  const primary = config?.colors.primary ?? "#4F46E5";
  const frame = embedded
    ? "flex h-[100dvh] w-full flex-col bg-white"
    : "mx-auto flex h-[100dvh] w-full max-w-xl flex-col bg-white shadow-lg sm:my-6 sm:h-[85vh] sm:rounded-xl";

  if (configError) {
    return (
      <main className={frame}>
        <p role="alert" className="m-auto max-w-sm p-6 text-center text-slate-700">
          {configError}
        </p>
      </main>
    );
  }

  if (!config) {
    return (
      <main className={frame}>
        <p role="status" className="m-auto text-slate-500">
          Loading the chat…
        </p>
      </main>
    );
  }

  return (
    <main className={frame} aria-label={`Chat with ${config.chatbot_name}`}>
      <header
        className="flex items-center gap-3 px-4 py-3 text-white sm:rounded-t-xl"
        style={{ backgroundColor: primary }}
      >
        {config.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
          <img
            src={config.logo_url}
            alt=""
            className="h-9 w-9 rounded-full bg-white object-contain"
          />
        ) : (
          // No picture chosen: the Nexora.ai mascot (backend decision 0039)
          <span
            aria-hidden="true"
            data-avatar="mascot"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15"
          >
            <MascotHead />
          </span>
        )}
        <div className="flex-1">
          <h1 className="text-base font-semibold">{config.chatbot_name}</h1>
          <p className="text-xs opacity-90">{config.tagline || config.display_name}</p>
        </div>
        {canAskForPerson ? (
          <button
            type="button"
            onClick={() => void talkToTeam()}
            disabled={asking}
            className="rounded-md border border-white/60 px-2 py-1 text-xs hover:bg-white/10 disabled:opacity-60"
          >
            Talk to the team
          </button>
        ) : null}
        {messages.length > 0 ? (
          <button
            type="button"
            onClick={newChat}
            className="rounded-md border border-white/60 px-2 py-1 text-xs hover:bg-white/10"
          >
            New chat
          </button>
        ) : null}
      </header>

      <div role="log" aria-live="polite" className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        <Bubble role="assistant" color={primary} content={config.welcome_message} />
        {messages.length === 0 && !sending && (config.suggested_questions ?? []).length > 0 ? (
          <ul aria-label="Suggested questions" className="flex flex-wrap gap-2">
            {(config.suggested_questions ?? []).map((question) => (
              <li key={question}>
                <button
                  type="button"
                  onClick={() => void send(question)}
                  className="rounded-full border bg-white px-3 py-1.5 text-left text-sm hover:bg-slate-50"
                  style={{ borderColor: primary, color: primary }}
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {messages.map((message) => (
          <Bubble
            key={message.id}
            role={message.role}
            color={primary}
            content={message.content}
            sources={message.sources}
            images={message.images}
            loadImage={(sourceId) =>
              conversation
                ? imageLink(publishableKey, conversation, sourceId)
                : Promise.reject(new Error("no conversation"))
            }
            agent={message.agent?.name}
          />
        ))}
        {sending && !withPerson ? (
          <p role="status" className="text-sm text-slate-500">
            {config.chatbot_name} is typing…
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

      {withPerson ? (
        <p role="status" className="mx-4 mb-2 text-center text-xs text-slate-500">
          You are chatting with our team. Replies appear here.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="mx-4 mb-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}

      <form onSubmit={onSubmit} className="flex gap-2 border-t border-slate-200 p-3">
        <label htmlFor={inputId} className="sr-only">
          Your question
        </label>
        <input
          id={inputId}
          value={draft}
          maxLength={4000}
          autoComplete="off"
          placeholder="Type your question…"
          onChange={(event) => setDraft(event.target.value)}
          className="flex-1 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900"
        />
        <button
          type="submit"
          disabled={sending || draft.trim() === ""}
          className="rounded-full px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          style={{ backgroundColor: primary }}
        >
          Send
        </button>
      </form>
      <p className="pb-2 text-center text-[10px] text-slate-400">Powered by Nexora.AI</p>
    </main>
  );
}

/**
 * One message. Under an answer, its sources when chat-service sends them (decision 0032):
 * only when the company's owner switched on "Show sources under answers"; otherwise it sends
 * none and nothing is shown. Small talk and "I don't know" never have sources.
 */
function Bubble({
  role,
  content,
  color,
  sources = [],
  images = [],
  loadImage,
  agent,
}: {
  role: ChatMessage["role"];
  content: string;
  color: string;
  sources?: Source[];
  images?: MessageImage[];
  loadImage?: LoadImage;
  agent?: string;
}) {
  const mine = role === "user";
  if (role === "system") {
    // "Priya has joined the chat." - a note in the middle, not a speech bubble
    return <p className="self-center px-4 text-center text-xs text-slate-500 italic">{content}</p>;
  }
  return (
    <div className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
      {role === "agent" && agent ? (
        <span className="px-2 text-xs font-medium text-slate-500">{agent}</span>
      ) : null}
      <p
        className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${
          mine ? "text-white" : "bg-slate-100 text-slate-900"
        }`}
        style={mine ? { backgroundColor: color } : undefined}
      >
        {/* The chatbot's answers can hold links (0025); the visitor's own text stays plain */}
        {mine ? content : withLinks(content)}
      </p>
      {!mine && images.length > 0 && loadImage ? (
        <ul aria-label="Pictures" className="flex max-w-[85%] flex-col gap-2">
          {images.map((image) => (
            <li key={image.knowledge_source_id}>
              <Picture image={image} load={loadImage} />
            </li>
          ))}
        </ul>
      ) : null}
      {!mine && sources.length > 0 ? <SourceList sources={sources} /> : null}
    </div>
  );
}

type LoadImage = (sourceId: string) => Promise<{ url: string; name: string }>;

/**
 * A picture from the company's knowledge under an answer (backend decision 0041): the link
 * is asked for when it is shown (it works for 1 hour; an expired one is asked for again
 * once). Clicking opens it full size in a new tab.
 */
function Picture({ image, load }: { image: MessageImage; load: LoadImage }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [retried, setRetried] = useState(false);

  useEffect(() => {
    let active = true;
    load(image.knowledge_source_id)
      .then((link) => active && setUrl(link.url))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per picture
  }, [image.knowledge_source_id]);

  function onBroken() {
    if (retried) {
      setFailed(true);
      return;
    }
    setRetried(true);
    load(image.knowledge_source_id)
      .then((link) => setUrl(link.url))
      .catch(() => setFailed(true));
  }

  if (failed) {
    return (
      <p className="px-2 text-xs text-slate-500">{image.name}: the picture could not be loaded.</p>
    );
  }
  if (url === null) {
    return (
      <div
        role="status"
        aria-label={`Loading ${image.name}`}
        className="h-40 w-56 animate-pulse rounded-xl bg-slate-100"
      />
    );
  }
  return (
    <figure className="flex flex-col gap-1">
      <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${image.name}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage link */}
        <img
          src={url}
          alt={image.name}
          onError={onBroken}
          className="max-h-64 max-w-full rounded-xl border border-slate-200 object-contain"
        />
      </a>
      <figcaption className="px-1 text-xs text-slate-500">{image.name}</figcaption>
    </figure>
  );
}

/**
 * "Sources: Returns policy, page 2 · Pricing". Website pages and files are links (http(s)
 * only, new tab, the website learns nothing about the chat: noopener noreferrer); uploaded
 * documents have no address and are named only. Plain text, never HTML.
 */
function SourceList({ sources }: { sources: Source[] }) {
  return (
    <div className="max-w-[85%] px-2 text-xs text-slate-500">
      <span>Sources:</span>
      <ul aria-label="Sources" className="mt-0.5 flex flex-col gap-0.5">
        {sources.map((source, index) => {
          const label = sourceLabel(source);
          return (
            <li key={`${source.knowledge_source_id}-${source.page ?? ""}-${index}`}>
              {isWebAddress(source.url) ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="break-all underline"
                >
                  {label}
                </a>
              ) : (
                label
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Add messages not shown yet (each once), in the order they were written. */
export function mergeMessages(list: ChatMessage[], newer: ChatMessage[]): ChatMessage[] {
  const shown = new Set(list.map((message) => message.id));
  return [...list, ...newer.filter((message) => !shown.has(message.id))];
}

/** The newest time the server gave a message (the visitor's pending one has none). */
function lastServerTime(messages: ChatMessage[]): string | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const at = messages[index].created_at;
    if (at) return at;
  }
  return null;
}

/** The source's title (a bare address without "https://"), plus ", page N" when known. */
function sourceLabel(source: Source): string {
  const title = (source.title || "Document").replace(/^https?:\/\//, "").replace(/\/$/, "");
  return source.page ? `${title}, page ${source.page}` : title;
}

/** A temporary id for the visitor's message until the server answers (outside the component,
 * so the React compiler's purity check is satisfied). */
function pendingId(): string {
  return `pending-${Date.now()}`;
}

/** The Nexora.ai mascot's head, small, for the chat header. */
function MascotHead() {
  return (
    <svg width="28" height="28" viewBox="0 0 64 64">
      <line x1="32" y1="6" x2="32" y2="14" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="6" r="4" fill="#FBBF24" />
      <rect x="5" y="27" width="7" height="16" rx="3.5" fill="#F97316" />
      <rect x="52" y="27" width="7" height="16" rx="3.5" fill="#F97316" />
      <rect x="9" y="13" width="46" height="40" rx="17" fill="#FFFFFF" />
      <rect x="9" y="41" width="46" height="12" rx="6" fill="#E2E8F0" opacity="0.7" />
      <rect
        x="15"
        y="20"
        width="34"
        height="23"
        rx="11"
        fill="#0B1120"
        stroke="#F97316"
        strokeWidth="1.5"
      />
      <circle cx="25" cy="31.5" r="4.5" fill="#F97316" stroke="#FDE68A" strokeWidth="1" />
      <circle cx="39" cy="31.5" r="4.5" fill="#F97316" stroke="#FDE68A" strokeWidth="1" />
      <circle cx="23.8" cy="30.2" r="1.4" fill="#FFFBEB" />
      <circle cx="37.8" cy="30.2" r="1.4" fill="#FFFBEB" />
    </svg>
  );
}
