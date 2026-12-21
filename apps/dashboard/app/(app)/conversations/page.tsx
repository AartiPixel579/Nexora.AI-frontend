"use client";

/**
 * Chat history: every conversation visitors had with the chatbot, and where each answer came
 * from. Owners and agents only (agents need it for handoffs). Visitors never see the sources.
 */
import { useId, useState } from "react";

import { ConversationList } from "@/components/conversations/ConversationList";
import { MessageThread } from "@/components/conversations/MessageThread";
import { Pagination } from "@/components/Pagination";
import { Button, Card, FormMessage, Spinner } from "@/components/ui";
import { PAGE_SIZE } from "@/lib/api";
import {
  CHANNEL_LABELS,
  MESSAGES_PAGE_SIZE,
  NO_FILTER,
  STATUS_LABELS,
  useConversation,
  useConversations,
  useMessages,
  type Channel,
  type ConversationFilter,
  type ConversationStatus,
} from "@/lib/conversations";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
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
      <div>
        <h1 className="text-2xl font-semibold">Conversations</h1>
        <p className="text-slate-600">
          What visitors asked your chatbot, its answers, and the sources each answer came from.
          Personal details are shown masked (for example &lt;PERSON_1&gt;).
        </p>
      </div>

      {openId ? (
        <Card>
          <OpenConversation id={openId} onBack={() => setOpenId(null)} />
        </Card>
      ) : (
        <Card>
          <Filters filter={filter} onChange={change} />
          {conversations.isPending ? <Spinner /> : null}
          {conversations.isError ? (
            <FormMessage kind="error">{errorMessage(conversations.error)}</FormMessage>
          ) : null}
          {conversations.data ? (
            <div className="flex flex-col gap-3">
              <ConversationList
                conversations={conversations.data.items}
                onOpen={(conversation) => setOpenId(conversation.id)}
              />
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={conversations.data.total}
                onChange={setPage}
              />
            </div>
          ) : null}
        </Card>
      )}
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
  const box = "rounded-md border border-slate-300 px-3 py-2";
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3 text-sm">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-status`} className="font-medium text-slate-700">
          Status
        </label>
        <select
          id={`${id}-status`}
          value={filter.status}
          onChange={(event) => onChange({ status: event.target.value as ConversationStatus | "" })}
          className={box}
        >
          <option value="">All</option>
          {(Object.keys(STATUS_LABELS) as ConversationStatus[]).map((value) => (
            <option key={value} value={value}>
              {STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-channel`} className="font-medium text-slate-700">
          From where
        </label>
        <select
          id={`${id}-channel`}
          value={filter.channel}
          onChange={(event) => onChange({ channel: event.target.value as Channel | "" })}
          className={box}
        >
          <option value="">All</option>
          {(Object.keys(CHANNEL_LABELS) as Channel[]).map((value) => (
            <option key={value} value={value}>
              {CHANNEL_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-from`} className="font-medium text-slate-700">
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
        <label htmlFor={`${id}-to`} className="font-medium text-slate-700">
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
  );
}

function OpenConversation({ id, onBack }: { id: string; onBack: () => void }) {
  const [page, setPage] = useState(1);
  const conversation = useConversation(id);
  const messages = useMessages(id, page);
  const failed = conversation.error ?? messages.error;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">
            {conversation.data
              ? `Conversation of ${formatDate(conversation.data.created_at)}`
              : "Conversation"}
          </h2>
          {conversation.data ? (
            <p className="text-xs text-slate-600">
              {CHANNEL_LABELS[conversation.data.channel]} ·{" "}
              {STATUS_LABELS[conversation.data.status]} · Language{" "}
              {conversation.data.language.toUpperCase()}
            </p>
          ) : null}
        </div>
        <Button variant="secondary" onClick={onBack}>
          Back to the list
        </Button>
      </div>
      {failed ? <FormMessage kind="error">{errorMessage(failed)}</FormMessage> : null}
      {messages.isPending ? <Spinner /> : null}
      {messages.data ? (
        <>
          <MessageThread messages={messages.data.items} />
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
