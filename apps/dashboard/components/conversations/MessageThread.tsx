/**
 * One conversation, oldest message first. Under each chatbot answer: the sources it came
 * from (document or web page, page number, link). Only owners and agents see this page;
 * visitors never get the sources.
 */
import {
  ROLE_LABELS,
  sourceLabel,
  type ChatMessage,
  type MessageSource,
} from "@/lib/conversations";
import { formatDate } from "@/lib/format";

const BUBBLE_LOOKS: Record<ChatMessage["role"], string> = {
  user: "self-start bg-slate-100 text-slate-900",
  assistant: "self-end bg-indigo-50 text-slate-900",
  agent: "self-end bg-green-50 text-slate-900",
  system: "self-center bg-white text-slate-600 italic",
};

export function MessageThread({ messages }: { messages: ChatMessage[] }) {
  if (messages.length === 0) {
    return <p className="text-sm text-slate-600">No messages in this conversation.</p>;
  }
  return (
    <ol aria-label="Messages" className="flex flex-col gap-3">
      {messages.map((message) => (
        <li
          key={message.id}
          aria-label={ROLE_LABELS[message.role]}
          className={`flex max-w-[85%] flex-col gap-1 rounded-lg px-4 py-3 ${BUBBLE_LOOKS[message.role]}`}
        >
          <p className="text-xs font-medium text-slate-500">
            {ROLE_LABELS[message.role]}
            {message.agent ? ` · ${message.agent.name}` : ""} · {formatDate(message.created_at)}
            {message.input_type === "voice" ? " · voice note" : ""}
          </p>
          <p className="whitespace-pre-wrap text-sm">{message.content}</p>
          {message.role === "assistant" ? <Sources sources={message.sources} /> : null}
        </li>
      ))}
    </ol>
  );
}

function Sources({ sources }: { sources: MessageSource[] }) {
  if (sources.length === 0) {
    return <p className="text-xs text-slate-500">No sources (small talk or not answered).</p>;
  }
  return (
    <div className="text-xs text-slate-600">
      <p className="font-medium">Sources</p>
      <ul className="list-disc pl-5">
        {sources.map((source) => (
          <li key={`${source.knowledge_source_id}-${source.page ?? ""}-${source.url ?? ""}`}>
            {isWebLink(source.url) ? (
              <a
                href={source.url!}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-700 underline"
              >
                {sourceLabel(source)}
              </a>
            ) : (
              sourceLabel(source)
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Only http(s) addresses become links (never "javascript:" or other schemes). */
function isWebLink(url: string | null): boolean {
  return url !== null && /^https?:\/\//i.test(url);
}
