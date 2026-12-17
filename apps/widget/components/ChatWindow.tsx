"use client";

/**
 * The chat a visitor sees (hosted chat page and website bubble): the company's branding,
 * the messages, and a box to ask. Answers come from the company's knowledge, with sources.
 *
 * The conversation starts with the first question; it is kept in the tab (sessionStorage),
 * so a reload keeps it. An expired conversation token simply starts a new conversation.
 */
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import {
  ChatError,
  loadConfig,
  saved,
  sendMessage,
  startConversation,
  type ChatMessage,
  type Conversation,
  type Source,
  type WidgetConfig,
} from "@/lib/chat";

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
    const question = draft.trim();
    if (!question || sending) return;
    setError(null);
    setSending(true);
    const pending: ChatMessage = {
      id: `pending-${Date.now()}`,
      role: "user",
      content: question,
      sources: [],
    };
    setMessages((list) => [...list, pending]);
    setDraft("");
    try {
      const { active, reply } = await ask(question, conversation);
      const next = [...messages, reply.user, reply.answer];
      setConversation(active);
      setMessages(next);
      saved.set(publishableKey, { conversation: active, messages: next });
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

  function newChat() {
    saved.clear(publishableKey);
    setConversation(null);
    setMessages([]);
    setError(null);
  }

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
        ) : null}
        <div className="flex-1">
          <h1 className="text-base font-semibold">{config.chatbot_name}</h1>
          <p className="text-xs opacity-90">{config.tagline || config.display_name}</p>
        </div>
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
        <Bubble role="assistant" color={primary} content={config.welcome_message} sources={[]} />
        {messages.map((message) => (
          <Bubble
            key={message.id}
            role={message.role}
            color={primary}
            content={message.content}
            sources={message.sources}
          />
        ))}
        {sending ? (
          <p role="status" className="text-sm text-slate-500">
            {config.chatbot_name} is typing…
          </p>
        ) : null}
        <div ref={endRef} />
      </div>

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
          className="flex-1 rounded-full border border-slate-300 px-4 py-2 text-sm"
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

function Bubble({
  role,
  content,
  sources,
  color,
}: {
  role: ChatMessage["role"];
  content: string;
  sources: Source[];
  color: string;
}) {
  const mine = role === "user";
  return (
    <div className={`flex flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
      <p
        className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${
          mine ? "text-white" : "bg-slate-100 text-slate-900"
        }`}
        style={mine ? { backgroundColor: color } : undefined}
      >
        {content}
      </p>
      {sources.length > 0 ? (
        <ul aria-label="Sources" className="flex max-w-[85%] flex-wrap gap-1 text-xs">
          {sources.map((source) => (
            <li key={`${source.knowledge_source_id}-${source.page ?? ""}`}>
              {source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-slate-300 px-2 py-0.5 text-slate-700 underline"
                >
                  {source.title}
                </a>
              ) : (
                <span className="rounded-full border border-slate-300 px-2 py-0.5 text-slate-600">
                  {source.title}
                  {source.page ? `, page ${source.page}` : ""}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
