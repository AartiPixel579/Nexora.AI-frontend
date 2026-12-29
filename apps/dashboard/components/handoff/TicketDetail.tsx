"use client";

/**
 * One handed-over chat (decision 0013 part b, backend 0035): the visitor's question, Mira's
 * summary, the live conversation, and what you can do:
 * - "Take this chat" (owners and Handoff specialists) when nobody has it;
 * - reply (the person it is assigned to): the visitor reads it in the chat;
 * - "Resolve": the visitor reads "… has left the chat"; "Offer the answer as knowledge" is
 *   ticked, so it waits in Learned answers (not for answers that fit only this case);
 * - "Reopen" a resolved chat; "Move to another type" (routes it again).
 * Admins see the ticket but not the conversation (they may not read chats).
 */
import { useState, type FormEvent } from "react";

import { MessageThread } from "@/components/conversations/MessageThread";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button, Card, FormMessage, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import {
  REASON_LABELS,
  inboxError,
  useAssign,
  useChangeQueryType,
  useLiveMessages,
  useReopen,
  useReply,
  useResolve,
  useTicket,
} from "@/lib/handoff";
import { useQueryTypes } from "@/lib/query-types";
import { usePermissions } from "@/lib/roles";
import { useFlash } from "@/lib/use-flash";

export function TicketDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { user } = useAuth();
  const can = usePermissions();
  const ticket = useTicket(id);
  // Everyone in the Handoff inbox reads the handed-over chat (backend 0033 update: chat-service
  // opens handed-over conversations to handoff.view), not only who reads every conversation
  const readsChat = can("viewConversations") || can("viewHandoffInbox");
  const messages = useLiveMessages(ticket.data?.conversation_id ?? null, readsChat);
  const [done, setDone] = useFlash<string>();
  const [error, setError] = useState<string | null>(null);

  if (ticket.isPending) return <Spinner />;
  if (ticket.isError) {
    return (
      <Card>
        <FormMessage kind="error">{inboxError(ticket.error)}</FormMessage>
        <Button variant="secondary" onClick={onClose}>
          Back to the list
        </Button>
      </Card>
    );
  }
  const data = ticket.data;
  const mine = data.assignee?.id === user?.id;
  const resolved = data.status === "resolved";

  return (
    <Card>
      <div className="flex flex-col gap-4" aria-label="Handed-over chat">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="flex flex-wrap items-center gap-2 text-xs text-nx-muted">
              <span className="rounded-full bg-nx-page px-2 py-0.5 font-semibold text-nx-ink dark:bg-white/6 dark:text-white">
                {data.query_type?.name ?? "No type"}
              </span>
              {REASON_LABELS[data.reason]} · {formatDate(data.created_at)}
            </p>
            <h2 className="text-lg font-semibold">“{data.question || "No question recorded"}”</h2>
            <p className="text-sm text-nx-muted">
              {data.assignee
                ? `${resolved ? "Answered by" : "Answering"}: ${mine ? "you" : data.assignee.name}`
                : "Waiting for someone"}
            </p>
          </div>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>

        {data.summary ? (
          <div className="rounded-[10px] bg-nx-tint px-4 py-3 text-sm dark:bg-[#16424d]">
            <p className="text-xs font-semibold text-nx-teal dark:text-nx-cyan">Mira’s summary</p>
            <p>{data.summary}</p>
          </div>
        ) : null}

        {done ? <FormMessage kind="success">{done}</FormMessage> : null}
        {error ? <FormMessage kind="error">{error}</FormMessage> : null}

        <Actions
          ticketId={id}
          status={data.status}
          assigned={data.assignee !== null}
          mine={mine}
          queryTypeId={data.query_type?.id ?? ""}
          onDone={(text) => {
            setError(null);
            setDone(text);
          }}
          onError={(text) => {
            setDone(null);
            setError(text);
          }}
        />

        {readsChat ? (
          <section aria-label="Conversation" className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Conversation</h3>
            {messages.isPending ? <Spinner /> : null}
            {messages.isError ? (
              <FormMessage kind="error">{inboxError(messages.error)}</FormMessage>
            ) : null}
            {messages.data ? <MessageThread messages={messages.data} /> : null}
          </section>
        ) : (
          <p className="text-sm text-nx-muted">Your role cannot read this conversation.</p>
        )}

        {mine && !resolved && can("answerHandoffs") ? (
          <ReplyBox
            ticketId={id}
            suggestion={data.suggested_reply}
            onError={(text) => setError(text)}
            onSent={() => setError(null)}
          />
        ) : null}
      </div>
    </Card>
  );
}

function Actions({
  ticketId,
  status,
  assigned,
  mine,
  queryTypeId,
  onDone,
  onError,
}: {
  ticketId: string;
  status: string;
  assigned: boolean;
  mine: boolean;
  queryTypeId: string;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const { user } = useAuth();
  const can = usePermissions();
  const assign = useAssign();
  const reopen = useReopen();
  const changeType = useChangeQueryType();
  const types = useQueryTypes();
  const [resolving, setResolving] = useState(false);
  const [moveTo, setMoveTo] = useState("");
  const resolved = status === "resolved";

  async function run(action: () => Promise<unknown>, text: string) {
    try {
      await action();
      onDone(text);
    } catch (caught) {
      onError(inboxError(caught));
    }
  }

  const others = (types.data ?? []).filter((type) => type.id !== queryTypeId);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!resolved && !assigned && can("answerHandoffs") && user ? (
        <Button
          disabled={assign.isPending}
          onClick={() =>
            void run(
              () => assign.mutateAsync({ id: ticketId, assigneeId: user.id }),
              "You took this chat. The visitor sees that you joined.",
            )
          }
        >
          Take this chat
        </Button>
      ) : null}
      {!resolved && mine ? <Button onClick={() => setResolving(true)}>Resolve</Button> : null}
      {resolved && (mine || can("manageQueryTypes")) ? (
        <Button
          variant="secondary"
          disabled={reopen.isPending}
          onClick={() =>
            void run(() => reopen.mutateAsync(ticketId), "Opened again. The visitor was told.")
          }
        >
          Reopen
        </Button>
      ) : null}
      {!resolved && others.length > 0 ? (
        <span className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            Move to
            <select
              value={moveTo}
              onChange={(event) => setMoveTo(event.target.value)}
              className="rounded-[10px] border border-nx-field bg-white px-2 py-1.5 dark:border-[#2a4b55] dark:bg-nx-navy"
            >
              <option value="">another type…</option>
              {others.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.name}
                </option>
              ))}
            </select>
          </label>
          <Button
            variant="secondary"
            disabled={!moveTo || changeType.isPending}
            onClick={() =>
              void run(async () => {
                await changeType.mutateAsync({ id: ticketId, queryTypeId: moveTo });
                setMoveTo("");
              }, "Moved. It goes to a specialist of that type who has the dashboard open, or waits there.")
            }
          >
            Move
          </Button>
        </span>
      ) : null}

      {resolving ? (
        <ResolveDialog
          ticketId={ticketId}
          onClose={() => setResolving(false)}
          onDone={onDone}
          onError={onError}
        />
      ) : null}
    </div>
  );
}

function ResolveDialog({
  ticketId,
  onClose,
  onDone,
  onError,
}: {
  ticketId: string;
  onClose: () => void;
  onDone: (text: string) => void;
  onError: (text: string) => void;
}) {
  const resolve = useResolve();
  const [note, setNote] = useState("");
  const [offer, setOffer] = useState(true);
  const [caseSpecific, setCaseSpecific] = useState(false);

  async function onConfirm() {
    try {
      await resolve.mutateAsync({
        id: ticketId,
        note,
        offerAsKnowledge: offer && !caseSpecific,
        caseSpecific,
      });
      onDone(
        offer && !caseSpecific
          ? "Resolved. Your answer waits in Learned answers for review."
          : "Resolved. The visitor can keep asking the assistant.",
      );
    } catch (caught) {
      onError(inboxError(caught));
    } finally {
      onClose();
    }
  }

  return (
    <ConfirmDialog
      title="Resolve this chat?"
      confirmLabel="Resolve"
      busy={resolve.isPending}
      onConfirm={() => void onConfirm()}
      onCancel={onClose}
      extra={
        <div className="flex flex-col gap-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={offer}
              disabled={caseSpecific}
              onChange={(event) => setOffer(event.target.checked)}
            />
            Offer my answer as knowledge (it waits in Learned answers for review)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={caseSpecific}
              onChange={(event) => setCaseSpecific(event.target.checked)}
            />
            My answer only fits this visitor’s case
          </label>
          <label className="flex flex-col gap-1">
            Note for the team (optional)
            <textarea
              value={note}
              maxLength={1000}
              rows={2}
              onChange={(event) => setNote(event.target.value)}
              className="rounded-[10px] border border-nx-field px-3 py-2 dark:border-[#2a4b55] dark:bg-nx-navy"
            />
          </label>
        </div>
      }
    >
      The visitor reads that you left the chat, and the assistant answers again.
    </ConfirmDialog>
  );
}

function ReplyBox({
  ticketId,
  suggestion,
  onError,
  onSent,
}: {
  ticketId: string;
  suggestion: string | null;
  onError: (text: string) => void;
  onSent: () => void;
}) {
  const reply = useReply();
  const [message, setMessage] = useState("");
  const [usedSuggestion, setUsedSuggestion] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    try {
      await reply.mutateAsync({ id: ticketId, message: text, usedSuggestion });
      setMessage("");
      setUsedSuggestion(false);
      onSent();
    } catch (caught) {
      onError(inboxError(caught));
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-[13px] font-semibold">
        Your reply
        <textarea
          value={message}
          maxLength={4000}
          rows={3}
          placeholder="The visitor reads this in the chat."
          onChange={(event) => setMessage(event.target.value)}
          className="rounded-[10px] border border-nx-field px-3 py-2 text-sm font-normal dark:border-[#2a4b55] dark:bg-nx-navy"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!message.trim() || reply.isPending}>
          {reply.isPending ? "Sending…" : "Send"}
        </Button>
        {suggestion && !message ? (
          <Button
            variant="secondary"
            onClick={() => {
              setMessage(suggestion);
              setUsedSuggestion(true);
            }}
          >
            Use Mira’s suggestion
          </Button>
        ) : null}
      </div>
    </form>
  );
}
