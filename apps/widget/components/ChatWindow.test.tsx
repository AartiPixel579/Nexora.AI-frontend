/** The chat page: branding, asking, sources (when sent), errors, and keeping the conversation. */
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ChatWindow } from "./ChatWindow";

const KEY = "pk_" + "a".repeat(40);
const CONFIG = "/api/widget-config";
const START = "/api/chat/v1/chat/conversations";
const SEND = "/api/chat/v1/chat/messages";

const config = {
  display_name: "Acme Bank",
  logo_url: null,
  colors: { primary: "#0F766E", secondary: "#99F6E4", background: "#FFFFFF", text: "#111827" },
  chatbot_name: "Asha",
  welcome_message: "Hi! How can I help you today?",
  tagline: "Here 24/7",
  languages: ["en", "hi"],
  default_language: "en",
  enabled_features: { voice: false, forms: false, human_handoff: false, learning: true },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function message(role: string, content: string, sources: unknown[] = [], id = crypto.randomUUID()) {
  return { id, conversation_id: "c1", role, content, sources, created_at: "2026-12-17T10:00:00Z" };
}

type Handler = (request: Request) => Response | Promise<Response>;

/** A fake backend: answers by path; records every request. */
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

const started = (token = "t1", id = "c1") =>
  json(
    { conversation: { id }, conversation_token: token, expires_at: "2026-12-18T10:00:00Z" },
    201,
  );

describe("ChatWindow", () => {
  it("shows the company's branding and welcome message", async () => {
    const api = backend({ [CONFIG]: () => json(config) });
    render(<ChatWindow publishableKey={KEY} />);

    expect(await screen.findByRole("heading", { name: "Asha" })).toBeInTheDocument();
    expect(screen.getByText("Here 24/7")).toBeInTheDocument();
    expect(screen.getByText("Hi! How can I help you today?")).toBeInTheDocument();
    expect(new URL(api.calls(CONFIG)[0].url).searchParams.get("key")).toBe(KEY);
  });

  it("keeps the message box readable on any page (its own white background and dark text)", async () => {
    backend({ [CONFIG]: () => json(config) });
    render(<ChatWindow publishableKey={KEY} embedded />);

    const box = await screen.findByRole("textbox");
    expect(box).toHaveClass("bg-white", "text-slate-900");
  });

  it("asks a question: starts the conversation once, then sends with the key and token", async () => {
    const api = backend({
      [CONFIG]: () => json(config),
      [START]: () => started(),
      [SEND]: [
        () =>
          json({
            user_message: message("user", "How do I reset my PIN?"),
            answer: message("assistant", "Open the app and tap Forgot PIN.", [
              {
                title: "PIN help",
                url: "https://acme.in/pin",
                page: null,
                knowledge_source_id: "s1",
              },
            ]),
            escalated: false,
          }),
        () =>
          json({
            user_message: message("user", "Thanks"),
            answer: message("assistant", "You're welcome!"),
            escalated: false,
          }),
      ],
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });

    await user.type(screen.getByLabelText("Your question"), "How do I reset my PIN?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Open the app and tap Forgot PIN.")).toBeInTheDocument();
    // The owner switched sources on (chat-service sent them): a link under the answer (0032)
    const sources = await screen.findByRole("list", { name: "Sources" });
    const link = within(sources).getByRole("link", { name: "PIN help" });
    expect(link).toHaveAttribute("href", "https://acme.in/pin");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link.getAttribute("rel")).toContain("noopener");
    expect(link.getAttribute("rel")).toContain("noreferrer");
    const start = api.calls(START)[0];
    expect(start.headers.get("X-Publishable-Key")).toBe(KEY);
    expect(await start.json()).toEqual({ language: "en" });
    const send = api.calls(SEND)[0];
    expect(send.headers.get("X-Publishable-Key")).toBe(KEY);
    expect(send.headers.get("X-Conversation-Token")).toBe("t1");
    expect(await send.json()).toEqual({ conversation_id: "c1", content: "How do I reset my PIN?" });

    await user.type(screen.getByLabelText("Your question"), "Thanks");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("You're welcome!")).toBeInTheDocument();
    expect(api.calls(START)).toHaveLength(1); // the same conversation
  });

  it("names an uploaded document with its page, without a link", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: () => started(),
      [SEND]: () =>
        json({
          user_message: message("user", "Fees?"),
          answer: message("assistant", "The fee is 100 rupees.", [
            { title: "Fee schedule", url: null, page: 3, knowledge_source_id: "s2" },
          ]),
          escalated: false,
        }),
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });
    await user.type(screen.getByLabelText("Your question"), "Fees?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("The fee is 100 rupees.")).toBeInTheDocument();
    const sources = screen.getByRole("list", { name: "Sources" });
    expect(within(sources).getByText("Fee schedule, page 3")).toBeInTheDocument();
    expect(within(sources).queryByRole("link")).not.toBeInTheDocument();
  });

  it("shows no sources when chat-service sends none (switch off, small talk)", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: () => started(),
      [SEND]: () =>
        json({
          user_message: message("user", "Fees?"),
          answer: message("assistant", "The fee is 100 rupees."),
          escalated: false,
        }),
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });
    await user.type(screen.getByLabelText("Your question"), "Fees?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("The fee is 100 rupees.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Sources" })).not.toBeInTheDocument();
    expect(screen.queryByText("Sources:")).not.toBeInTheDocument();
  });

  it("links website files and pages, never other addresses", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: () => started(),
      [SEND]: () =>
        json({
          user_message: message("user", "Forms?"),
          answer: message("assistant", "Here is the form.", [
            {
              title: "https://www.acme.in/forms/",
              url: "https://www.acme.in/forms/",
              page: null,
              knowledge_source_id: "s3",
            },
            {
              title: "Renewal form",
              url: "https://www.acme.in/files/renewal.pdf#page=1",
              page: 1,
              knowledge_source_id: "s4",
            },
            { title: "Bad", url: "javascript:alert(1)", page: null, knowledge_source_id: "s5" },
          ]),
          escalated: false,
        }),
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });
    await user.type(screen.getByLabelText("Your question"), "Forms?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    const sources = await screen.findByRole("list", { name: "Sources" });
    expect(within(sources).getByRole("link", { name: "www.acme.in/forms" })).toHaveAttribute(
      "href",
      "https://www.acme.in/forms/",
    );
    expect(within(sources).getByRole("link", { name: "Renewal form, page 1" })).toHaveAttribute(
      "href",
      "https://www.acme.in/files/renewal.pdf#page=1",
    );
    expect(within(sources).getByText("Bad")).toBeInTheDocument();
    expect(within(sources).getAllByRole("link")).toHaveLength(2); // not the javascript: one
  });

  it("shows the visitor's own words, not the server's masked copy", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: () => started(),
      [SEND]: () =>
        json({
          // the server saved and used only the masked text (privacy, decision 0009)
          user_message: message("user", "give me <PERSON_1> profile"),
          answer: message("assistant", "Sorry, I don't have information about that yet."),
          escalated: false,
        }),
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });
    await user.type(screen.getByLabelText("Your question"), "give me aarti profile");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText(/I don't have information/)).toBeInTheDocument();
    expect(screen.getByText("give me aarti profile")).toBeInTheDocument();
    expect(screen.queryByText(/<PERSON_1>/)).not.toBeInTheDocument();
  });

  it("keeps the question and shows the server's message when the answer fails", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: () => started(),
      [SEND]: () =>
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
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });
    await user.type(screen.getByLabelText("Your question"), "Hello?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Sorry, I can't answer right now.");
    expect(screen.getByLabelText("Your question")).toHaveValue("Hello?"); // nothing lost
  });

  it("starts a new conversation once when the old token is no longer accepted", async () => {
    window.sessionStorage.setItem(
      `nexora-chat:${KEY}`,
      JSON.stringify({ conversation: { id: "old", token: "expired" }, messages: [] }),
    );
    const api = backend({
      [CONFIG]: () => json(config),
      [START]: () => started("t2", "c2"),
      [SEND]: [
        () => json({ error: { code: "not_authenticated", message: "expired" } }, 401),
        () =>
          json({
            user_message: message("user", "Still there?"),
            answer: message("assistant", "Yes!"),
            escalated: false,
          }),
      ],
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });
    await user.type(screen.getByLabelText("Your question"), "Still there?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Yes!")).toBeInTheDocument();
    expect(api.calls(SEND).map((call) => call.headers.get("X-Conversation-Token"))).toEqual([
      "expired",
      "t2",
    ]);
  });

  it("keeps the conversation after a reload, and New chat clears it", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: () => started(),
      [SEND]: () =>
        json({
          user_message: message("user", "Hours?", [], "u1"),
          answer: message("assistant", "We open at 9.", [], "a1"),
          escalated: false,
        }),
    });
    const user = userEvent.setup();
    const first = render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });
    await user.type(screen.getByLabelText("Your question"), "Hours?");
    await user.click(screen.getByRole("button", { name: "Send" }));
    await screen.findByText("We open at 9.");
    first.unmount();

    render(<ChatWindow publishableKey={KEY} />); // like a page reload
    expect(await screen.findByText("We open at 9.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New chat" }));
    await waitFor(() => expect(screen.queryByText("We open at 9.")).not.toBeInTheDocument());
    expect(window.sessionStorage.getItem(`nexora-chat:${KEY}`)).toBeNull();
  });

  it.each([
    [401, "This chat link is not valid"],
    [403, "This chatbot is not allowed on this website"],
    [503, "The chat is not available right now"],
  ])("explains a %s when loading the chat", async (status, text) => {
    backend({ [CONFIG]: () => json({ error: { code: "x", message: "x" } }, status) });
    render(<ChatWindow publishableKey={KEY} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.queryByLabelText("Your question")).not.toBeInTheDocument();
  });

  it("does not send an empty question", async () => {
    const api = backend({ [CONFIG]: () => json(config) });
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });

    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(api.calls(START)).toHaveLength(0);
  });

  it("sends a suggested question when it is tapped, then hides the chips (0036)", async () => {
    const api = backend({
      [CONFIG]: () =>
        json({ ...config, suggested_questions: ["What are your fees?", "Open hours?"] }),
      [START]: () => started(),
      [SEND]: () =>
        json({
          user_message: message("user", "What are your fees?"),
          answer: message("assistant", "Our fees are on the pricing page."),
          escalated: false,
        }),
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);

    const chips = await screen.findByRole("list", { name: "Suggested questions" });
    expect(
      within(chips)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["What are your fees?", "Open hours?"]);
    await user.click(within(chips).getByRole("button", { name: "What are your fees?" }));

    expect(await screen.findByText("Our fees are on the pricing page.")).toBeInTheDocument();
    expect(await api.calls(SEND)[0].json()).toMatchObject({ content: "What are your fees?" });
    expect(screen.queryByRole("list", { name: "Suggested questions" })).not.toBeInTheDocument();
  });

  it("shows no chips when the company has none (older backends too)", async () => {
    backend({ [CONFIG]: () => json(config) });
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });

    expect(screen.queryByRole("list", { name: "Suggested questions" })).not.toBeInTheDocument();
  });

  it("tells visitors which languages they can write in", async () => {
    backend({
      [CONFIG]: () => json({ ...config, languages: ["en", "hi", "es", "fr", "de"] }),
    });
    const user = userEvent.setup();
    render(<ChatWindow publishableKey={KEY} />);

    const badge = await screen.findByRole("button", {
      name: "Languages: English, हिन्दी, Español, Français, Deutsch",
    });
    expect(badge).toHaveTextContent("EN · HI · ES · FR · DE");
    await user.click(badge);
    expect(screen.getByRole("note")).toHaveTextContent("I reply in the same one.");
  });

  it("shows no language badge for a single language", async () => {
    backend({ [CONFIG]: () => json({ ...config, languages: ["en"] }) });
    render(<ChatWindow publishableKey={KEY} />);
    await screen.findByRole("heading", { name: "Asha" });

    expect(screen.queryByRole("button", { name: /^Languages:/ })).not.toBeInTheDocument();
  });
});
