/** Pictures under an answer (backend decision 0041): the link is asked for with the key and
 *  this conversation's token, shown full size on click; a failure is said in words. */
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ChatWindow } from "./ChatWindow";

const KEY = "pk_" + "a".repeat(40);
const CONFIG = "/api/widget-config";
const START = "/api/chat/v1/chat/conversations";
const SEND = "/api/chat/v1/chat/messages";
const MENU = "44444444-4444-4444-8444-444444444444";
const LINK = `/api/chat/v1/chat/conversations/c1/images/${MENU}`;

const config = {
  display_name: "Acme Cafe",
  logo_url: null,
  colors: { primary: "#0F766E", secondary: "#99F6E4", background: "#FFFFFF", text: "#111827" },
  chatbot_name: "Asha",
  welcome_message: "Hi!",
  languages: ["en"],
  default_language: "en",
  enabled_features: { human_handoff: false },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function message(role: string, content: string, images: unknown[] = []) {
  return {
    id: crypto.randomUUID(),
    conversation_id: "c1",
    role,
    content,
    sources: [],
    images,
    created_at: "2026-12-29T10:00:00Z",
  };
}

function backend(handlers: Record<string, (request: Request) => Response>) {
  const calls: Request[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(new URL(String(input), "http://localhost:3001"), init);
      calls.push(request.clone());
      const handler = handlers[new URL(request.url).pathname];
      return handler ? handler(request) : new Response("no fake answer", { status: 599 });
    }),
  );
  return { calls: (path: string) => calls.filter((call) => new URL(call.url).pathname === path) };
}

const started = () =>
  json(
    { conversation: { id: "c1" }, conversation_token: "t1", expires_at: "2026-12-30T10:00:00Z" },
    201,
  );

async function ask(question: string) {
  const user = userEvent.setup();
  render(<ChatWindow publishableKey={KEY} />);
  await screen.findByRole("heading", { name: "Asha" });
  await user.type(screen.getByLabelText("Your question"), question);
  await user.click(screen.getByRole("button", { name: "Send" }));
}

const answerWithMenu = () =>
  json({
    user_message: message("user", "foto del menú"),
    answer: message("assistant", "Aquí está nuestro menú.", [
      { knowledge_source_id: MENU, name: "Lunch menu" },
    ]),
    escalated: false,
  });

describe("pictures in answers", () => {
  it("shows the picture under the answer, opening full size", async () => {
    const api = backend({
      [CONFIG]: () => json(config),
      [START]: started,
      [SEND]: answerWithMenu,
      [LINK]: () =>
        json({
          url: "https://storage.example.com/menu.png?sig=1",
          name: "Lunch menu",
          content_type: "image/png",
          expires_at: "2026-12-29T11:00:00Z",
        }),
    });

    await ask("foto del menú");

    const pictures = await screen.findByRole("list", { name: "Pictures" });
    const image = await within(pictures).findByRole("img", { name: "Lunch menu" });
    expect(image).toHaveAttribute("src", "https://storage.example.com/menu.png?sig=1");
    const open = within(pictures).getByRole("link", { name: "Open Lunch menu" });
    expect(open).toHaveAttribute("target", "_blank");
    expect(open).toHaveAttribute("rel", "noopener noreferrer");
    const [call] = api.calls(LINK);
    expect(call.headers.get("x-publishable-key")).toBe(KEY);
    expect(call.headers.get("x-conversation-token")).toBe("t1");
  });

  it("says so when the picture cannot be loaded", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: started,
      [SEND]: answerWithMenu,
      [LINK]: () => json({ error: { code: "not_found", message: "Gone." } }, 404),
    });

    await ask("menu?");

    expect(
      await screen.findByText("Lunch menu: the picture could not be loaded."),
    ).toBeInTheDocument();
    expect(screen.getByText("Aquí está nuestro menú.")).toBeInTheDocument();
  });

  it("asks for a new link once when the old one stopped working", async () => {
    let n = 0;
    const api = backend({
      [CONFIG]: () => json(config),
      [START]: started,
      [SEND]: answerWithMenu,
      [LINK]: () =>
        json({
          url: `https://storage.example.com/menu.png?sig=${++n}`,
          name: "Lunch menu",
          content_type: "image/png",
          expires_at: "2026-12-29T11:00:00Z",
        }),
    });

    await ask("menu?");
    const image = await screen.findByRole("img", { name: "Lunch menu" });
    fireEvent.error(image);

    expect(await screen.findByRole("img", { name: "Lunch menu" })).toHaveAttribute(
      "src",
      "https://storage.example.com/menu.png?sig=2",
    );
    fireEvent.error(screen.getByRole("img", { name: "Lunch menu" }));
    expect(
      await screen.findByText("Lunch menu: the picture could not be loaded."),
    ).toBeInTheDocument();
    expect(api.calls(LINK)).toHaveLength(2);
  });

  it("shows no pictures for answers without any (older servers too)", async () => {
    backend({
      [CONFIG]: () => json(config),
      [START]: started,
      [SEND]: () => {
        const answer = message("assistant", "We open at 9.");
        delete (answer as { images?: unknown }).images;
        return json({ user_message: message("user", "hours?"), answer, escalated: false });
      },
    });

    await ask("hours?");

    expect(await screen.findByText("We open at 9.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Pictures" })).not.toBeInTheDocument();
  });
});
