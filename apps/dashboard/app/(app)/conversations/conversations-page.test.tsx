/** Chat history: owners and agents see conversations and the sources of each answer. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { toQuery } from "@/lib/conversations";
import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import ConversationsPage from "./page";

const BASE = "/api/chat/v1/chat/conversations";
const LIST = `GET ${BASE}`;
const ONE = (id = "c1") => `GET ${BASE}/${id}`;
const MESSAGES = (id = "c1") => `GET ${BASE}/${id}/messages`;

type Row = Record<string, unknown>;

function conversation(changes: Row = {}): Row {
  return {
    id: "c1",
    status: "active",
    channel: "widget",
    language: "en",
    external_ref: null,
    ticket_id: null,
    created_at: "2026-12-21T09:00:00Z",
    last_message_at: "2026-12-21T09:05:00Z",
    message_count: 4,
    ...changes,
  };
}

function message(changes: Row = {}): Row {
  return {
    id: crypto.randomUUID(),
    conversation_id: "c1",
    role: "user",
    content: "What is an AI Studio?",
    sources: [],
    agent: null,
    created_at: "2026-12-21T09:00:00Z",
    input_type: "text",
    audio_id: null,
    ...changes,
  };
}

const page = (items: Row[], total = items.length) => json({ page: 1, page_size: 20, total, items });

const query = (request: Request) => new URL(request.url).searchParams;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Conversations page", () => {
  it.each(["owner", "agent"] as const)(
    "shows a %s the conversation with the sources of each answer",
    async (role) => {
      const backend = mockFetch({
        ...sessionAs(role),
        [LIST]: () => page([conversation()]),
        [ONE()]: () => json(conversation()),
        [MESSAGES()]: () =>
          page([
            message(),
            message({
              role: "assistant",
              content: "An AI Studio is a team that builds AI tools with you.",
              sources: [
                {
                  title: "AI Studios",
                  url: "https://www.pixelvyne.ai/studios",
                  page: null,
                  knowledge_source_id: "s1",
                },
                {
                  title: "Company profile",
                  url: null,
                  page: 3,
                  knowledge_source_id: "s2",
                },
              ],
            }),
            message({ content: "<PERSON_1> here, thanks" }),
            message({ role: "assistant", content: "You're welcome!", sources: [] }),
          ]),
      });
      const user = userEvent.setup();
      renderWithProviders(<ConversationsPage />);

      const row = await screen.findByRole("listitem", { name: /Conversation of/ });
      expect(row).toHaveTextContent("Website chat · 4 messages · Language EN");
      expect(row).toHaveTextContent("Active");

      await user.click(within(row).getByRole("button", { name: "Open" }));

      const thread = await screen.findByRole("list", { name: "Messages" });
      const answers = within(thread).getAllByRole("listitem", { name: "Chatbot" });
      expect(answers).toHaveLength(2);
      const link = within(answers[0]).getByRole("link", { name: "AI Studios" });
      expect(link).toHaveAttribute("href", "https://www.pixelvyne.ai/studios");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(answers[0]).toHaveTextContent("Company profile · page 3"); // no link: no URL
      expect(answers[1]).toHaveTextContent("No sources");
      // personal details stay masked, as stored
      expect(within(thread).getByText("<PERSON_1> here, thanks")).toBeInTheDocument();
      expect(query(backend.calls(MESSAGES())[0]).get("page_size")).toBe("100");

      await user.click(screen.getByRole("button", { name: "Back to the list" }));
      expect(await screen.findByRole("listitem", { name: /Conversation of/ })).toBeInTheDocument();
    },
  );

  it.each(["admin", "viewer", "knowledge_editor"] as const)(
    "tells a %s they have no access, without calling chat-service",
    async (role) => {
      const backend = mockFetch(sessionAs(role));
      renderWithProviders(<ConversationsPage />);

      // in the app, RequireAuth waits for the login; here: wait until the role is known
      await waitFor(() => expect(backend.calls("GET /api/core/v1/auth/me")).toHaveLength(1));
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Your role has no access to the chat history.",
      );
      expect(backend.keys().some((key) => key.startsWith("GET /api/chat"))).toBe(false);
    },
  );

  it("filters by status, where from, and dates", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([conversation()]),
    });
    const user = userEvent.setup();
    renderWithProviders(<ConversationsPage />);
    await screen.findByRole("listitem", { name: /Conversation of/ });

    await user.selectOptions(screen.getByLabelText("Status"), "With an agent");
    await user.selectOptions(screen.getByLabelText("From where"), "Company's server (API)");

    await waitFor(() => expect(backend.calls(LIST)).toHaveLength(3));
    const last = query(backend.calls(LIST)[2]);
    expect(last.get("status")).toBe("handed_off");
    expect(last.get("channel")).toBe("api");
    expect(last.get("page")).toBe("1");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(backend.calls(LIST).length).toBeGreaterThanOrEqual(4));
    const cleared = query(backend.calls(LIST).at(-1)!);
    expect(cleared.has("status")).toBe(false);
    expect(cleared.has("channel")).toBe(false);
  });

  it("sends whole days: 'to' is the start of the day after", () => {
    const sent = toQuery(
      { status: "", channel: "", fromDate: "2026-12-20", toDate: "2026-12-21" },
      2,
    );
    expect(new Date(sent.from!)).toEqual(new Date(2026, 11, 20));
    expect(new Date(sent.to!)).toEqual(new Date(2026, 11, 22));
    expect(sent.page).toBe(2);
    expect(sent).not.toHaveProperty("status");
  });

  it("says so when there are no conversations yet", async () => {
    mockFetch({ ...sessionAs("agent"), [LIST]: () => page([]) });
    renderWithProviders(<ConversationsPage />);

    expect(await screen.findByText("No conversations here yet.")).toBeInTheDocument();
  });

  it("shows the server's problem instead of crashing", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => apiError(503, "service_unavailable"),
    });
    renderWithProviders(<ConversationsPage />);

    expect(
      await screen.findByText("The server is not reachable right now. Try again soon."),
    ).toHaveAttribute("role", "alert");
  });

  it("never turns a non-web address into a link", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([conversation()]),
      [ONE()]: () => json(conversation()),
      [MESSAGES()]: () =>
        page([
          message({
            role: "assistant",
            content: "Answer",
            sources: [
              { title: "Bad", url: "javascript:alert(1)", page: null, knowledge_source_id: "s1" },
            ],
          }),
        ]),
    });
    const user = userEvent.setup();
    renderWithProviders(<ConversationsPage />);
    const row = await screen.findByRole("listitem", { name: /Conversation of/ });
    await user.click(within(row).getByRole("button", { name: "Open" }));

    const answer = await screen.findByRole("listitem", { name: "Chatbot" });
    expect(answer).toHaveTextContent("Bad");
    expect(within(answer).queryByRole("link")).toBeNull();
  });
});
