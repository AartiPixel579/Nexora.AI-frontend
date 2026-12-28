"use client";

/**
 * Handoff inbox (decision 0013 part b, backend 0035): the chats the assistant handed over to
 * a person. Waiting / In progress / Resolved, by query type, "Only my types". Opening one
 * shows the visitor's question, Mira's summary and the live conversation, where the
 * specialist replies, and resolves (offering the answer as knowledge for Learned answers).
 * The bell's items link here with ?ticket=<id>.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { TicketDetail } from "@/components/handoff/TicketDetail";
import { Pagination } from "@/components/Pagination";
import { FormMessage, PageHeader, Spinner } from "@/components/ui";
import { PAGE_SIZE, type CoreTicket, type TicketStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import {
  REASON_LABELS,
  STATUS_TABS,
  inboxError,
  preview,
  useTickets,
  type InboxFilter,
} from "@/lib/handoff";
import { useQueryTypes } from "@/lib/query-types";
import { usePermissions } from "@/lib/roles";

export default function HandoffInboxPage() {
  const can = usePermissions();
  if (!can("viewHandoffInbox")) {
    return <FormMessage kind="error">Your role has no access to the Handoff inbox.</FormMessage>;
  }
  return <Inbox />;
}

function Inbox() {
  const { user } = useAuth();
  const can = usePermissions();
  const router = useRouter();
  const pathname = usePathname();
  const openId = useSearchParams()?.get("ticket") ?? null;
  const isSpecialist = user?.role === "agent";
  const [filter, setFilter] = useState<InboxFilter>({
    status: "open",
    queryTypeId: "",
    mine: isSpecialist,
  });
  const [page, setPage] = useState(1);
  const tickets = useTickets(filter, page);
  const types = useQueryTypes();
  const tab = STATUS_TABS.find((item) => item.status === filter.status) ?? STATUS_TABS[0];

  function change(changes: Partial<InboxFilter>) {
    setFilter({ ...filter, ...changes });
    setPage(1);
  }

  function open(id: string | null) {
    router.replace(id ? `${pathname}?ticket=${id}` : pathname);
  }

  return (
    <>
      <PageHeader
        title="Handoff inbox"
        description={
          can("answerHandoffs")
            ? "Chats your assistant handed to a person. Switch on Available to get new ones at once; reply here and the visitor reads it in the chat."
            : "Chats your assistant handed to a person, and who is answering them."
        }
      />

      {openId ? <TicketDetail id={openId} onClose={() => open(null)} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Status" className="flex gap-1">
          {STATUS_TABS.map((item) => (
            <button
              key={item.status}
              type="button"
              role="tab"
              aria-selected={filter.status === item.status}
              onClick={() => change({ status: item.status as TicketStatus })}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                filter.status === item.status
                  ? "bg-nx-teal text-white dark:bg-nx-cyan dark:text-nx-navy"
                  : "text-nx-muted hover:bg-nx-page dark:hover:bg-white/6"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          Query type
          <select
            value={filter.queryTypeId}
            onChange={(event) => change({ queryTypeId: event.target.value })}
            className="rounded-[10px] border border-nx-field bg-white px-2 py-1.5 dark:border-[#2a4b55] dark:bg-nx-navy"
          >
            <option value="">All types</option>
            {(types.data ?? []).map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </label>
        {can("answerHandoffs") ? (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={filter.mine}
              onChange={(event) => change({ mine: event.target.checked })}
            />
            Only my types and my chats
          </label>
        ) : null}
      </div>

      {tickets.isPending ? <Spinner /> : null}
      {tickets.isError ? <FormMessage kind="error">{inboxError(tickets.error)}</FormMessage> : null}
      {tickets.data ? (
        tickets.data.items.length === 0 ? (
          <p className="text-sm text-nx-muted">{tab.empty}</p>
        ) : (
          <>
            <ul aria-label="Handed-over chats" className="flex flex-col gap-2">
              {tickets.data.items.map((ticket) => (
                <TicketRow
                  key={ticket.id}
                  ticket={ticket}
                  selected={ticket.id === openId}
                  onOpen={() => open(ticket.id)}
                />
              ))}
            </ul>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={tickets.data.total}
              onChange={setPage}
            />
          </>
        )
      ) : null}
    </>
  );
}

function TicketRow({
  ticket,
  selected,
  onOpen,
}: {
  ticket: CoreTicket;
  selected: boolean;
  onOpen: () => void;
}) {
  return (
    <li aria-label={preview(ticket)}>
      <button
        type="button"
        onClick={onOpen}
        aria-current={selected ? "true" : undefined}
        className={`flex w-full flex-col gap-1 rounded-2xl border px-4 py-3 text-left transition-colors ${
          selected
            ? "border-nx-teal bg-nx-tint dark:border-nx-cyan dark:bg-[#16424d]"
            : "border-nx-line bg-white hover:border-nx-teal dark:border-nx-line-dark dark:bg-nx-card-dark"
        }`}
      >
        <span className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-nx-page px-2 py-0.5 font-semibold dark:bg-white/6">
            {ticket.query_type?.name ?? "No type"}
          </span>
          <span className="text-nx-muted">{REASON_LABELS[ticket.reason]}</span>
          <span className="ml-auto text-nx-muted">{formatDate(ticket.created_at)}</span>
        </span>
        <span className="text-sm font-semibold">“{preview(ticket)}”</span>
        <span className="text-xs text-nx-muted">
          {ticket.assignee
            ? `${ticket.status === "resolved" ? "Answered" : "Answering"}: ${ticket.assignee.name}`
            : "Waiting for someone"}
        </span>
      </button>
    </li>
  );
}
