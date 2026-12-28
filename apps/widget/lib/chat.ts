/**
 * The chat page's calls (contracts: core.yaml GET /v1/widget/config, chat.yaml conversations
 * and messages). Every call carries the company's publishable key; the conversation token
 * proves this visitor owns the conversation.
 */

export type Colors = { primary: string; secondary: string; background: string; text: string };

export type WidgetConfig = {
  display_name: string;
  logo_url: string | null;
  colors: Colors;
  chatbot_name: string;
  welcome_message: string;
  tagline: string | null;
  /** Up to 3 chips under the welcome message (backend decision 0036); older backends: none */
  suggested_questions?: string[];
  languages: string[];
  default_language: string;
};

export type Source = {
  title: string;
  url: string | null;
  page: number | null;
  knowledge_source_id: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant" | "agent" | "system";
  content: string;
  sources: Source[];
};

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

export async function sendMessage(
  key: string,
  conversation: Conversation,
  content: string,
): Promise<{ user: ChatMessage; answer: ChatMessage }> {
  const body = await read<{ user_message: ChatMessage; answer: ChatMessage }>(
    await fetch("/api/chat/v1/chat/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Publishable-Key": key,
        "X-Conversation-Token": conversation.token,
      },
      body: JSON.stringify({ conversation_id: conversation.id, content }),
    }),
  );
  return { user: body.user_message, answer: body.answer };
}

/** Keeps the visitor's conversation while the tab is open (survives a reload). */
export const saved = {
  get(key: string): { conversation: Conversation; messages: ChatMessage[] } | null {
    try {
      const raw = window.sessionStorage.getItem(`nexora-chat:${key}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  set(key: string, value: { conversation: Conversation; messages: ChatMessage[] }) {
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
