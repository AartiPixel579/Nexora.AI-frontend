/**
 * The conversations as cards in the left pane (decision 0015, from the mockup): when and in
 * which language, how many answers the assistant could not give (backend 0037), the visitor's
 * first question, how many messages and from where.
 */
import { CHANNEL_LABELS, STATUS_LABELS, type Conversation } from "@/lib/conversations";
import { formatDate } from "@/lib/format";

type Props = {
  conversations: Conversation[];
  openId: string | null;
  onOpen: (conversation: Conversation) => void;
};

export function ConversationList({ conversations, openId, onOpen }: Props) {
  if (conversations.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-nx-field px-6 py-10 text-center text-sm text-nx-muted dark:border-[#2a4b55] dark:text-[#9fc0c8]">
        No conversations here yet.
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2">
      {conversations.map((conversation) => {
        const count = conversation.message_count ?? 0;
        const unanswered = conversation.unanswered_count ?? 0;
        const when = conversation.last_message_at ?? conversation.created_at;
        const open = conversation.id === openId;
        return (
          <li key={conversation.id}>
            <button
              type="button"
              aria-label={`Conversation of ${formatDate(when)}`}
              aria-current={open ? "true" : undefined}
              onClick={() => onOpen(conversation)}
              className={`flex w-full flex-col gap-1 rounded-2xl border px-4 py-3 text-left transition-colors ${
                open
                  ? "border-nx-teal bg-nx-tint dark:border-nx-cyan dark:bg-[#16424d]"
                  : "border-nx-line bg-white hover:border-nx-field dark:border-nx-line-dark dark:bg-nx-card-dark"
              }`}
            >
              <span className="flex flex-wrap items-center gap-2 text-xs text-nx-muted dark:text-[#9fc0c8]">
                {formatDate(when)} · {conversation.language.toUpperCase()}
                {unanswered > 0 ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                    {unanswered} unanswered
                  </span>
                ) : conversation.status !== "active" ? (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                    {STATUS_LABELS[conversation.status]}
                  </span>
                ) : count > 0 ? (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 font-semibold text-green-800">
                    Answered
                  </span>
                ) : null}
              </span>
              <span className="line-clamp-2 font-semibold break-words text-nx-ink dark:text-white">
                {conversation.first_question ?? "No question yet"}
              </span>
              <span className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                {count} {count === 1 ? "message" : "messages"} ·{" "}
                {CHANNEL_LABELS[conversation.channel].toLowerCase()}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
