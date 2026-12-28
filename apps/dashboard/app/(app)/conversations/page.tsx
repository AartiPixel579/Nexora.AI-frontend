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
import { useState } from "react";

import { WriteAnswerForm } from "@/components/candidates/WriteAnswerForm";
import { ConversationList } from "@/components/conversations/ConversationList";
import { MessageThread } from "@/components/conversations/MessageThread";
import { Pagination } from "@/components/Pagination";
import { Button, FormMessage, PageHeader, SearchField, Spinner } from "@/components/ui";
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
import { useDebounced } from "@/lib/use-debounced";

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
  const [search, setSearch] = useState("");
  const words = useDebounced(search);
  const conversations = useConversations({ ...filter, search: words }, page);

  function change(changes: Partial<ConversationFilter>) {
    setFilter({ ...filter, ...changes });
    setPage(1);
  }

  return (
    <>
      <PageHeader
        title="Conversations"
        description="What visitors asked, how your assistant answered, and where each answer came from. Personal details are masked."
        actions={<DateFilter filter={filter} onChange={change} />}
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(300px,390px)_1fr]">
        {/* On small screens the list hides while a conversation is open */}
        <section
          aria-label="Conversation list"
          className={`nexora-glass flex flex-col overflow-hidden rounded-2xl ${openId ? "max-lg:hidden" : ""}`}
        >
          <div className="flex flex-col gap-2.5 border-b border-nx-line p-3 dark:border-nx-line-dark">
            <SearchField
              label="Search questions and answers"
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              className="w-full"
            />
            <ViewChips filter={filter} onChange={change} />
          </div>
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
              <div className="px-3 empty:hidden">
                <Pagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  total={conversations.data.total}
                  onChange={setPage}
                />
              </div>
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

/** The chips of the mockup: All / Unanswered / Handed off / Resolved. */
function ViewChips({
  filter,
  onChange,
}: {
  filter: ConversationFilter;
  onChange: (changes: Partial<ConversationFilter>) => void;
}) {
  return (
    <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
      {(Object.keys(VIEWS) as ConversationView[]).map((view) => (
        <button
          key={view}
          type="button"
          aria-pressed={filter.view === view}
          onClick={() => onChange({ view })}
          className={`rounded-full border px-3 py-1 text-[13px] font-medium ${
            filter.view === view
              ? "border-nx-navy bg-nx-navy text-white dark:border-nx-cyan dark:bg-nx-cyan dark:text-nx-navy"
              : "border-nx-field bg-white text-nx-ink hover:bg-nx-page dark:border-[#2a4b55] dark:bg-transparent dark:text-[#e6f0f3]"
          }`}
        >
          {VIEWS[view]}
        </button>
      ))}
    </div>
  );
}

/** The date filter, small, in the page header: from – to, and Clear when set. */
function DateFilter({
  filter,
  onChange,
}: {
  filter: ConversationFilter;
  onChange: (changes: Partial<ConversationFilter>) => void;
}) {
  const box =
    "min-h-9 rounded-[10px] border border-nx-field bg-white px-2.5 py-1.5 text-sm dark:border-[#2a4b55] dark:bg-nx-navy";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <input
        type="date"
        aria-label="From date"
        title="From date"
        value={filter.fromDate}
        onChange={(event) => onChange({ fromDate: event.target.value })}
        className={box}
      />
      <span aria-hidden="true" className="text-nx-muted">
        –
      </span>
      <input
        type="date"
        aria-label="To date"
        title="To date"
        value={filter.toDate}
        onChange={(event) => onChange({ toDate: event.target.value })}
        className={box}
      />
      {filter.fromDate || filter.toDate || filter.view !== "all" ? (
        <Button
          variant="secondary"
          className="min-h-9! py-1.5!"
          onClick={() => onChange({ ...NO_FILTER, search: filter.search })}
        >
          Clear
        </Button>
      ) : null}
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
