/** A person in the chat (backend decision 0035): hand-over, live messages, Talk to the team. */
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChatWindow, mergeMessages } from "./ChatWindow";

const KEY = "pk_" + "b".repeat(40);
const CONFIG = "/api/widget-config";
const START = "/api/chat/v1/chat/conversations";
const SEND = "/api/chat/v1/chat/messages";
const MESSAGES = "/api/chat/v1/chat/conversations/c1/messages";
const ONE = "/api/chat/v1/chat/conversations/c1";
const HANDOFF = "/api/chat/v1/chat/conversations/c1/handoff";

const config = (handoff = true) => ({
  display_name: "Acme Bank",
  logo_url: null,
  colors: { primary: "#0F766E", secondary: "#99F6E4", background: "#FFFFFF", text: "#111827" },
  chatbot_name: "Asha",
  welcome_message: "Hi! How can I help you today?",
  tagline: null,
  languages: ["en"],
  default_language: "en",
  enabled_features: { voice: false, forms: false, human_handoff: handoff, learning: true },
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const message = (
  id: string,
  role: string,
  content: string,
  at: string,
  agent: { id: string; name: string } | null = null,
) => ({ id, conversation_id: "c1", role, content, sources: [], agent, created_at: at });

type Handler = (request: Request) => Response | Promise<Response>;

function backend(handlers: Record<string, Handler | Handler[]>) {
  const calls: Request[] = [];
  const counters: Record<string, number> = {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(new URL(String(input), "http://localhost:3001"), init);
      calls.push(request.clone());
      const path = new URL(request.url).pathname;
      const handler = handlers[path];
      if (!handler) return new Response("no fake answer", { status: 599 });
      if (Array.isArray(handler)) {
        const index = Math.min(counters[path] ?? 0, handler.length - 1);
        counters[path] = (counters[path] ?? 0) + 1;
        return handler[index](request);
      }
      return handler(request);
    }),
  );
  return { calls: (path: string) => calls.filter((call) => new URL(call.url).pathname === path) };
}

const started = () =>
  json(
    { conversation: { id: "c1" }, conversation_token: "t1", expires_at: "2026-12-29T10:00:00Z" },
    201,
  );
const page = (items: unknown[]) => json({ page: 1, page_size: 100, total: items.length, items });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.sessionStorage.clear();
});
afterEach(() => vi.useRealTimers());

async function ask(text: string) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  await user.type(await screen.findByLabelText("Your question"), text);
  await user.click(screen.getByRole("button", { name: "Send" }));
  return user;
}

const later = async (ms = 3_000) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe("ChatWindow with a person", () => {
  it("after a hand-over, shows who joined and the specialist's replies as they come", async () => {
    const api = backend({
      [CONFIG]: () => json(config()),
      [START]: started,
      [SEND]: () =>
        json({
          user_message: message("u1", "user", "Where is my refund?", "2026-12-28T10:00:00Z"),
          answer: message(
            "a1",
            "assistant",
            "I'm connecting you with our Billing team. Please stay in this chat.",
            "2026-12-28T10:00:01Z",
          ),
          escalated: true,
        }),
      [MESSAGES]: [
        () => page([message("s1", "system", "Priya has joined the chat.", "2026-12-28T10:00:02Z")]),
        () =>
          page([
            message("g1", "agent", "Hi! Your refund was sent today.", "2026-12-28T10:00:09Z", {
              id: "p1",
              name: "Priya",
            }),
          ]),
      ],
      [ONE]: () => json({ id: "c1", status: "handed_off" }),
    });
    render(<ChatWindow publishableKey={KEY} />);

    await ask("Where is my refund?");
    expect(await screen.findByText(/I'm connecting you with our Billing team/)).toBeVisible();
    expect(await screen.findByText("Priya has joined the chat.")).toBeVisible();
    expect(screen.getByText("You are chatting with our team. Replies appear here.")).toBeVisible();
    expect(new URL(api.calls(MESSAGES)[0].url).searchParams.get("after")).toBe(
      "2026-12-28T10:00:01Z",
    );
    expect(api.calls(MESSAGES)[0].headers.get("X-Conversation-Token")).toBe("t1");

    await later();
    expect(await screen.findByText("Hi! Your refund was sent today.")).toBeVisible();
    expect(screen.getByText("Priya")).toBeVisible(); // the specialist's name over the reply
    expect(new URL(api.calls(MESSAGES).at(-1)!.url).searchParams.get("after")).toBe(
      "2026-12-28T10:00:02Z",
    );
  });

  it("while a person has the chat, the visitor's message gets no bot answer", async () => {
    window.sessionStorage.setItem(
      `nexora-chat:${KEY}`,
      JSON.stringify({
        conversation: { id: "c1", token: "t1" },
        messages: [message("s1", "system", "Priya has joined the chat.", "2026-12-28T10:00:02Z")],
        withPerson: true,
      }),
    );
    const api = backend({
      [CONFIG]: () => json(config()),
      [SEND]: () =>
        json(message("u2", "user", "Thanks! When will it arrive?", "2026-12-28T10:01:00Z"), 202),
      [MESSAGES]: () => page([]),
    });
    render(<ChatWindow publishableKey={KEY} />);

    await ask("Thanks! When will it arrive?");
    expect(await screen.findByText("Thanks! When will it arrive?")).toBeVisible();
    expect(screen.queryByText(/is typing/)).not.toBeInTheDocument();
    expect(api.calls(SEND)).toHaveLength(1);
    await later();
    expect(screen.getAllByText("Thanks! When will it arrive?")).toHaveLength(1);
  });

  it("stops looking once the person has left the chat", async () => {
    window.sessionStorage.setItem(
      `nexora-chat:${KEY}`,
      JSON.stringify({
        conversation: { id: "c1", token: "t1" },
        messages: [message("s1", "system", "Priya has joined the chat.", "2026-12-28T10:00:02Z")],
        withPerson: true,
      }),
    );
    const api = backend({
      [CONFIG]: () => json(config()),
      [MESSAGES]: () =>
        page([
          message(
            "s2",
            "system",
            "Priya has left the chat. You can keep asking me.",
            "2026-12-28T10:05:00Z",
          ),
        ]),
      [ONE]: () => json({ id: "c1", status: "active" }),
    });
    render(<ChatWindow publishableKey={KEY} />);

    expect(
      await screen.findByText("Priya has left the chat. You can keep asking me."),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.queryByText("You are chatting with our team. Replies appear here."),
      ).not.toBeInTheDocument(),
    );
    const looked = api.calls(MESSAGES).length;
    await later(9_000);
    expect(api.calls(MESSAGES)).toHaveLength(looked);
  });

  it("Talk to the team hands the chat over", async () => {
    const api = backend({
      [CONFIG]: () => json(config()),
      [START]: started,
      [SEND]: () =>
        json({
          user_message: message("u1", "user", "How do returns work?", "2026-12-28T10:00:00Z"),
          answer: message("a1", "assistant", "Within 30 days.", "2026-12-28T10:00:01Z"),
          escalated: false,
        }),
      [HANDOFF]: () => json({ conversation: { id: "c1" }, ticket_id: "t9" }),
      [MESSAGES]: () =>
        page([
          message(
            "a2",
            "assistant",
            "I'm connecting you with our team. Please stay in this chat.",
            "2026-12-28T10:00:05Z",
          ),
          message("s1", "system", "Our team is busy right now.", "2026-12-28T10:00:06Z"),
        ]),
      [ONE]: () => json({ id: "c1", status: "handed_off" }),
    });
    render(<ChatWindow publishableKey={KEY} />);

    const user = await ask("How do returns work?");
    await screen.findByText("Within 30 days.");
    await user.click(screen.getByRole("button", { name: "Talk to the team" }));

    expect(await screen.findByText("Our team is busy right now.")).toBeVisible();
    expect(api.calls(HANDOFF)[0].headers.get("X-Conversation-Token")).toBe("t1");
    expect(screen.queryByRole("button", { name: "Talk to the team" })).not.toBeInTheDocument();
  });

  it("offers Talk to the team only when the company has it on, and after a question", async () => {
    backend({ [CONFIG]: () => json(config(false)) });
    render(<ChatWindow publishableKey={KEY} />);

    await screen.findByRole("heading", { name: "Asha" });
    expect(screen.queryByRole("button", { name: "Talk to the team" })).not.toBeInTheDocument();
  });

  it("shows the server's message when the team cannot be reached", async () => {
    backend({
      [CONFIG]: () => json(config()),
      [START]: started,
      [SEND]: () =>
        json({
          user_message: message("u1", "user", "Hi", "2026-12-28T10:00:00Z"),
          answer: message("a1", "assistant", "Hello!", "2026-12-28T10:00:01Z"),
          escalated: false,
        }),
      [HANDOFF]: () =>
        json(
          {
            error: {
              code: "service_unavailable",
              message: "Sorry, I can't answer right now. Please try again in a moment.",
            },
          },
          503,
        ),
    });
    render(<ChatWindow publishableKey={KEY} />);

    const user = await ask("Hi");
    await screen.findByText("Hello!");
    await user.click(screen.getByRole("button", { name: "Talk to the team" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Sorry, I can't answer right now.");
    expect(screen.getByRole("button", { name: "Talk to the team" })).toBeVisible();
  });
});

describe("mergeMessages", () => {
  it("adds each message once", () => {
    const one = message("m1", "user", "a", "2026-12-28T10:00:00Z") as never;
    const two = message("m2", "agent", "b", "2026-12-28T10:00:01Z") as never;
    expect(mergeMessages([one], [one, two])).toEqual([one, two]);
  });
});
