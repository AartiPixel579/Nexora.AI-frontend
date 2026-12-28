/**
 * The conversations as rows in the left pane (decision 0015, from the mockup): when and in
 * which language, how many answers the assistant could not give (backend 0037), the visitor's
 * first question, how many messages and from where.
 */
import { CHANNEL_LABELS, STATUS_LABELS, type Conversation } from "@/lib/conversations";
import { formatDate, formatShort } from "@/lib/format";

type Props = {
  conversations: Conversation[];
  openId: string | null;
  onOpen: (conversation: Conversation) => void;
};

export function ConversationList({ conversations, openId, onOpen }: Props) {
  if (conversations.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-sm text-nx-muted dark:text-[#9fc0c8]">
        No conversations here.
      </p>
    );
  }
  return (
    <ul className="flex flex-col divide-y divide-nx-line dark:divide-nx-line-dark">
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
              className={`flex w-full flex-col gap-0.5 px-4 py-2.5 text-left transition-colors ${
                open ? "bg-nx-tint dark:bg-[#16424d]" : "hover:bg-nx-page dark:hover:bg-white/4"
              }`}
            >
              <span className="flex items-center justify-between gap-2 text-xs text-nx-muted dark:text-[#9fc0c8]">
                <span>
                  {formatShort(when)} · {conversation.language.toUpperCase()}
                </span>
                {unanswered > 0 ? (
                  <span className="font-semibold text-amber-800 dark:text-amber-300">
                    {unanswered} unanswered
                  </span>
                ) : conversation.status !== "active" ? (
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {STATUS_LABELS[conversation.status]}
                  </span>
                ) : count > 0 ? (
                  <span className="font-semibold text-green-700 dark:text-green-300">Answered</span>
                ) : null}
              </span>
              <span className="line-clamp-1 font-semibold break-words text-nx-ink dark:text-white">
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
