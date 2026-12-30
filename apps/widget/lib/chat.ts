/**
 * The chat page's calls (contracts: core.yaml GET /v1/widget/config, chat.yaml conversations
 * and messages). Every call carries the company's publishable key; the conversation token
 * proves this visitor owns the conversation.
 *
 * A person in the chat (backend decision 0035): when the assistant hands the chat over (or
 * the visitor asks with "Talk to the team"), the widget asks every 3 seconds for newer
 * messages (?after=): "… has joined the chat.", the specialist's replies, "… has left the
 * chat." While a person has the chat, the visitor's messages go to them (202, no answer).
 */

export type Colors = { primary: string; secondary: string; background: string; text: string };

export type WidgetConfig = {
  display_name: string;
  logo_url: string | null;
  /** "mascot" or "logo" (backend 0039); logo_url is null while the mascot is chosen */
  avatar?: "mascot" | "logo";
  colors: Colors;
  chatbot_name: string;
  welcome_message: string;
  tagline: string | null;
  /** Up to 3 chips under the welcome message (backend decision 0036); older backends: none */
  suggested_questions?: string[];
  languages: string[];
  default_language: string;
  /** human_handoff: "Talk to the team" is offered (core switches it off while hidden) */
  enabled_features?: { human_handoff?: boolean };
};

export type Source = {
  title: string;
  url: string | null;
  page: number | null;
  knowledge_source_id: string;
};

/** A picture shown with an answer (backend decision 0041); its link comes from imageLink(). */
export type MessageImage = { knowledge_source_id: string; name: string };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "agent" | "system";
  content: string;
  sources: Source[];
  /** Pictures under an answer; missing from older servers */
  images?: MessageImage[];
  /** From the server; missing on the visitor's message while it is being sent */
  created_at?: string;
  /** The specialist, on their replies (role "agent") */
  agent?: { id: string; name: string } | null;
};

/** How often the widget looks for new messages while a person has the chat */
export const LIVE_EVERY_MS = 3_000;

export type Conversation = { id: string; token: string };

export class ChatError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function read<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => null);
  if (response.ok && body) return body as T;
  const message =
    body?.error?.message ??
    (response.status >= 500
      ? "The chat is not available right now. Please try again in a moment."
      : "Something went wrong. Please try again.");
  throw new ChatError(response.status, message);
}

export async function loadConfig(key: string): Promise<WidgetConfig> {
  return read(await fetch(`/api/widget-config?key=${encodeURIComponent(key)}`));
}

export async function startConversation(key: string, language?: string): Promise<Conversation> {
  const body = await read<{ conversation: { id: string }; conversation_token: string }>(
    await fetch("/api/chat/v1/chat/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Publishable-Key": key },
      body: JSON.stringify(language ? { language } : {}),
    }),
  );
  return { id: body.conversation.id, token: body.conversation_token };
}

function headers(key: string, conversation: Conversation): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "X-Publishable-Key": key,
    "X-Conversation-Token": conversation.token,
  };
}

/** The answer, or none (answer null) while a person has the chat (202: saved for them).
 * escalated: this answer handed the chat over to a person. */
export async function sendMessage(
  key: string,
  conversation: Conversation,
  content: string,
): Promise<{ user: ChatMessage; answer: ChatMessage | null; escalated: boolean }> {
  const response = await fetch("/api/chat/v1/chat/messages", {
    method: "POST",
    headers: headers(key, conversation),
    body: JSON.stringify({ conversation_id: conversation.id, content }),
  });
  if (response.status === 202) {
    return { user: await read<ChatMessage>(response), answer: null, escalated: false };
  }
  const body = await read<{ user_message: ChatMessage; answer: ChatMessage; escalated?: boolean }>(
    response,
  );
  return { user: body.user_message, answer: body.answer, escalated: body.escalated === true };
}

/** Messages written after `after` (a message's created_at), oldest first. */
export async function newerMessages(
  key: string,
  conversation: Conversation,
  after: string,
): Promise<ChatMessage[]> {
  const query = new URLSearchParams({ after, page_size: "100" });
  const body = await read<{ items: ChatMessage[] }>(
    await fetch(`/api/chat/v1/chat/conversations/${conversation.id}/messages?${query}`, {
      headers: headers(key, conversation),
    }),
  );
  return body.items;
}

/** A short-lived link (1 hour) to a picture this conversation was shown (decision 0041). */
export async function imageLink(
  key: string,
  conversation: Conversation,
  sourceId: string,
): Promise<{ url: string; name: string }> {
  return read<{ url: string; name: string }>(
    await fetch(
      `/api/chat/v1/chat/conversations/${conversation.id}/images/${encodeURIComponent(sourceId)}`,
      { headers: headers(key, conversation) },
    ),
  );
}

/** Is a person still in the chat? ("handed_off"; "active" once they left) */
export async function conversationStatus(key: string, conversation: Conversation) {
  const body = await read<{ status: "active" | "handed_off" | "closed" }>(
    await fetch(`/api/chat/v1/chat/conversations/${conversation.id}`, {
      headers: headers(key, conversation),
    }),
  );
  return body.status;
}

/** "Talk to the team": hand the chat over to a person (safe to ask twice). */
export async function askForPerson(key: string, conversation: Conversation): Promise<void> {
  await read(
    await fetch(`/api/chat/v1/chat/conversations/${conversation.id}/handoff`, {
      method: "POST",
      headers: headers(key, conversation),
      body: JSON.stringify({}),
    }),
  );
}

/** Keeps the visitor's conversation while the tab is open (survives a reload). */
type Saved = { conversation: Conversation; messages: ChatMessage[]; withPerson?: boolean };

export const saved = {
  get(key: string): Saved | null {
    try {
      const raw = window.sessionStorage.getItem(`nexora-chat:${key}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: Saved) {
    try {
      window.sessionStorage.setItem(`nexora-chat:${key}`, JSON.stringify(value));
    } catch {
      // storage can be blocked (private mode, third-party iframe): the chat still works
    }
  },
  clear(key: string) {
    try {
      window.sessionStorage.removeItem(`nexora-chat:${key}`);
    } catch {
      // ignore
    }
  },
};
