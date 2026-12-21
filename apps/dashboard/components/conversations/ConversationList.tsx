/** The chat history as a list: when, where from, status, how many messages. */
import { CHANNEL_LABELS, STATUS_LABELS, type Conversation } from "@/lib/conversations";
import { formatDate } from "@/lib/format";

import { Button } from "../ui";

type Props = {
  conversations: Conversation[];
  onOpen: (conversation: Conversation) => void;
};

export function ConversationList({ conversations, onOpen }: Props) {
  if (conversations.length === 0) {
    return <p className="text-sm text-slate-600">No conversations here yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-slate-200">
      {conversations.map((conversation) => {
        const count = conversation.message_count ?? 0;
        const when = conversation.last_message_at ?? conversation.created_at;
        return (
          <li
            key={conversation.id}
            aria-label={`Conversation of ${formatDate(when)}`}
            className="flex items-center justify-between gap-4 py-3"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-900">{formatDate(when)}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                  {STATUS_LABELS[conversation.status]}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {CHANNEL_LABELS[conversation.channel]} · {count}{" "}
                {count === 1 ? "message" : "messages"} · Language{" "}
                {conversation.language.toUpperCase()}
              </p>
            </div>
            <Button variant="secondary" onClick={() => onOpen(conversation)}>
              Open
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
