"use client";

/**
 * Conversations (decision 0015, from the mockup): what visitors asked, how the assistant
 * answered and where each answer came from, in two panes. The list has the chips All /
 * Unanswered / Handed off / Resolved and the date filter; the open conversation shows the
 * sources under each answer and, under an answer the assistant could not give, "Write an
 * answer" (backend 0037) and "Add knowledge". Owners and handoff specialists only; visitors
 * never see the sources. Personal details are shown masked.
 */
import Link from "next/link";
import { useId, useState } from "react";

import { WriteAnswerForm } from "@/components/candidates/WriteAnswerForm";
import { ConversationList } from "@/components/conversations/ConversationList";
import { MessageThread } from "@/components/conversations/MessageThread";
import { Pagination } from "@/components/Pagination";
import { Button, FormMessage, PageHeader, Spinner } from "@/components/ui";
import { PAGE_SIZE } from "@/lib/api";
import {
  CHANNEL_LABELS,
  MESSAGES_PAGE_SIZE,
  NO_FILTER,
  STATUS_LABELS,
  VIEWS,
  useConversation,
  useConversations,
  useMessages,
  type ChatMessage,
  type ConversationFilter,
  type ConversationView,
} from "@/lib/conversations";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { languageName } from "@/components/branding/LanguagesField";
import { usePermissions } from "@/lib/roles";

export default function ConversationsPage() {
  const can = usePermissions();
  if (!can("viewConversations")) {
    return <FormMessage kind="error">Your role has no access to the chat history.</FormMessage>;
  }
  return <Conversations />;
}

function Conversations() {
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<ConversationFilter>(NO_FILTER);
  const [page, setPage] = useState(1);
  const conversations = useConversations(filter, page);

  function change(changes: Partial<ConversationFilter>) {
    setFilter({ ...filter, ...changes });
    setPage(1);
  }

  return (
    <>
      <PageHeader
        title="Conversations"
        description="What visitors asked, how your assistant answered, and where each answer came from. Personal details are masked."
      />
      <Filters filter={filter} onChange={change} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(300px,380px)_1fr]">
        {/* On small screens the list hides while a conversation is open */}
        <section
          aria-label="Conversation list"
          className={`flex flex-col gap-3 ${openId ? "max-lg:hidden" : ""}`}
        >
          {conversations.isPending ? <Spinner /> : null}
          {conversations.isError ? (
            <FormMessage kind="error">{errorMessage(conversations.error)}</FormMessage>
          ) : null}
          {conversations.data ? (
            <>
              <ConversationList
                conversations={conversations.data.items}
                openId={openId}
                onOpen={(conversation) => setOpenId(conversation.id)}
              />
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={conversations.data.total}
                onChange={setPage}
              />
            </>
          ) : null}
        </section>

        <section
          aria-label="Open conversation"
          className={`nexora-glass min-h-80 rounded-2xl p-5 ${openId ? "" : "max-lg:hidden"}`}
        >
          {openId ? (
            <OpenConversation key={openId} id={openId} onBack={() => setOpenId(null)} />
          ) : (
            <p className="py-24 text-center text-sm text-nx-muted dark:text-[#9fc0c8]">
              Choose a conversation to read it.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Filters({
  filter,
  onChange,
}: {
  filter: ConversationFilter;
  onChange: (changes: Partial<ConversationFilter>) => void;
}) {
  const id = useId();
  const box =
    "min-h-10 rounded-[10px] border border-nx-field bg-white px-3 py-2 text-sm dark:border-[#2a4b55] dark:bg-nx-navy";
  return (
    <div className="flex flex-wrap items-end gap-3 text-sm">
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as ConversationView[]).map((view) => (
          <button
            key={view}
            type="button"
            aria-pressed={filter.view === view}
            onClick={() => onChange({ view })}
            className={`min-h-10 rounded-full border px-4 font-semibold ${
              filter.view === view
                ? "border-nx-teal bg-nx-teal text-white dark:border-nx-cyan dark:bg-nx-cyan dark:text-nx-navy"
                : "border-nx-field bg-white text-nx-ink hover:bg-nx-page dark:border-[#2a4b55] dark:bg-transparent dark:text-[#e6f0f3]"
            }`}
          >
            {VIEWS[view]}
          </button>
        ))}
      </div>
      <div className="ml-auto flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-from`} className="text-xs font-semibold text-nx-muted">
            From date
          </label>
          <input
            id={`${id}-from`}
            type="date"
            value={filter.fromDate}
            onChange={(event) => onChange({ fromDate: event.target.value })}
            className={box}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-to`} className="text-xs font-semibold text-nx-muted">
            To date
          </label>
          <input
            id={`${id}-to`}
            type="date"
            value={filter.toDate}
            onChange={(event) => onChange({ toDate: event.target.value })}
            className={box}
          />
        </div>
        <Button variant="secondary" onClick={() => onChange(NO_FILTER)}>
          Clear
        </Button>
      </div>
    </div>
  );
}

function OpenConversation({ id, onBack }: { id: string; onBack: () => void }) {
  const can = usePermissions();
  const [page, setPage] = useState(1);
  const [writing, setWriting] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const conversation = useConversation(id);
  const messages = useMessages(id, page);
  const failed = conversation.error ?? messages.error;

  /** The visitor's question that the assistant could not answer: the message just before. */
  function questionFor(answer: ChatMessage): string {
    const items = messages.data?.items ?? [];
    const at = items.findIndex((message) => message.id === answer.id);
    for (let index = at - 1; index >= 0; index -= 1) {
      if (items[index].role === "user") return items[index].content;
    }
    return "";
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-nx-ink dark:text-white">
            {conversation.data ? formatDate(conversation.data.created_at) : "Conversation"}
          </h2>
          {conversation.data ? (
            <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
              {CHANNEL_LABELS[conversation.data.channel]} ·{" "}
              {languageName(conversation.data.language)} · {STATUS_LABELS[conversation.data.status]}
            </p>
          ) : null}
        </div>
        <Button variant="secondary" onClick={onBack} className="lg:hidden">
          Back to the list
        </Button>
      </div>
      {sent ? (
        <FormMessage kind="success">
          Sent to Learned answers. Once approved, your assistant answers this question itself.
        </FormMessage>
      ) : null}
      {failed ? <FormMessage kind="error">{errorMessage(failed)}</FormMessage> : null}
      {messages.isPending ? <Spinner /> : null}
      {messages.data ? (
        <>
          <MessageThread
            messages={messages.data.items}
            renderUnanswered={(message) =>
              writing === message.id ? (
                <WriteAnswerForm
                  question={questionFor(message)}
                  onDone={(done) => {
                    setWriting(null);
                    setSent(done);
                  }}
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {can("writeAnswers") ? (
                    <Button
                      onClick={() => {
                        setSent(false);
                        setWriting(message.id);
                      }}
                    >
                      Write an answer
                    </Button>
                  ) : null}
                  {can("editSources") ? (
                    <Link
                      href="/knowledge"
                      className="inline-flex min-h-10 items-center rounded-[10px] border border-nx-field px-4 text-sm font-semibold text-nx-ink hover:bg-nx-page dark:border-[#2a4b55] dark:text-[#e6f0f3]"
                    >
                      Add knowledge
                    </Link>
                  ) : null}
                </div>
              )
            }
          />
          <Pagination
            page={page}
            pageSize={MESSAGES_PAGE_SIZE}
            total={messages.data.total}
            onChange={setPage}
          />
        </>
      ) : null}
    </div>
  );
}
