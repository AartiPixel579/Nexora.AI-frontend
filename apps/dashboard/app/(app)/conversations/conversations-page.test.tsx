/** Conversations (decision 0015): two panes, chips, dates, sources, "Write an answer" (0037). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NO_FILTER, toQuery } from "@/lib/conversations";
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
    unanswered_count: 0,
    first_question: "What is an AI Studio?",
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
    unanswered: false,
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

      const row = await screen.findByRole("button", { name: /Conversation of/ });
      expect(row).toHaveTextContent("What is an AI Studio?"); // the first question
      expect(row).toHaveTextContent("4 messages · website chat");
      expect(row).toHaveTextContent("Answered");

      await user.click(row);

      const thread = await screen.findByRole("list", { name: "Messages" });
      const answers = within(thread).getAllByRole("listitem", { name: "Assistant" });
      expect(answers).toHaveLength(2);
      const link = within(answers[0]).getByRole("link", { name: "AI Studios" });
      expect(link).toHaveAttribute("href", "https://www.pixelvyne.ai/studios");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(answers[0]).toHaveTextContent("Company profile · page 3"); // no link: no URL
      expect(answers[1]).toHaveTextContent("No sources");
      // personal details stay masked, as stored
      expect(within(thread).getByText("<PERSON_1> here, thanks")).toBeInTheDocument();
      expect(query(backend.calls(MESSAGES())[0]).get("page_size")).toBe("100");

      expect(row).toHaveAttribute("aria-current", "true");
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

  it("filters with the chips (All, Unanswered, Handed off, Resolved) and dates", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([conversation()]),
    });
    const user = userEvent.setup();
    renderWithProviders(<ConversationsPage />);
    await screen.findByRole("button", { name: /Conversation of/ });
    const chips = within(screen.getByRole("group", { name: "Show" }));
    expect(chips.getAllByRole("button").map((chip) => chip.textContent)).toEqual([
      "All",
      "Unanswered",
      "Handed off",
      "Resolved",
    ]);

    await user.click(chips.getByRole("button", { name: "Unanswered" }));
    await waitFor(() => expect(backend.calls(LIST)).toHaveLength(2));
    expect(query(backend.calls(LIST)[1]).get("unanswered")).toBe("true");
    expect(query(backend.calls(LIST)[1]).has("status")).toBe(false);

    await user.click(chips.getByRole("button", { name: "Handed off" }));
    await waitFor(() => expect(backend.calls(LIST)).toHaveLength(3));
    expect(query(backend.calls(LIST)[2]).get("status")).toBe("handed_off");
    expect(query(backend.calls(LIST)[2]).has("unanswered")).toBe(false);

    await user.click(chips.getByRole("button", { name: "Resolved" }));
    await waitFor(() => expect(backend.calls(LIST)).toHaveLength(4));
    expect(query(backend.calls(LIST)[3]).get("status")).toBe("closed");

    await user.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(backend.calls(LIST).length).toBeGreaterThanOrEqual(5));
    const cleared = query(backend.calls(LIST).at(-1)!);
    expect(cleared.has("status")).toBe(false);
    expect(cleared.has("unanswered")).toBe(false);
    expect(chips.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
  });

  it("searches questions and answers (backend decision 0038)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => json({ page: 1, page_size: 20, total: 0, items: [] }),
    });
    const user = userEvent.setup();
    renderWithProviders(<ConversationsPage />);
    await screen.findByText("No conversations here.");

    await user.type(
      screen.getByRole("searchbox", { name: "Search questions and answers" }),
      "refund",
    );

    await waitFor(() =>
      expect(new URL(backend.calls(LIST).at(-1)!.url).searchParams.get("search")).toBe("refund"),
    );
    expect(toQuery({ ...NO_FILTER, search: "  " }, 1).search).toBeUndefined();
  });

  it("sends whole days: 'to' is the start of the day after", () => {
    const sent = toQuery(
      { view: "all", fromDate: "2026-12-20", toDate: "2026-12-21", search: "" },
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

    expect(await screen.findByText("No conversations here.")).toBeInTheDocument();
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
    await user.click(await screen.findByRole("button", { name: /Conversation of/ }));

    const answer = await screen.findByRole("listitem", { name: "Assistant" });
    expect(answer).toHaveTextContent("Bad");
    expect(within(answer).queryByRole("link")).toBeNull();
  });

  it("shows the pictures an answer showed the visitor (backend decision 0041)", async () => {
    const menu = "44444444-4444-4444-8444-444444444444";
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([conversation()]),
      [ONE()]: () => json(conversation()),
      [MESSAGES()]: () =>
        page([
          message({
            role: "assistant",
            content: "Here is our menu.",
            images: [
              { knowledge_source_id: menu, name: "Lunch menu" },
              { knowledge_source_id: "s9", name: "Old map" },
            ],
          }),
        ]),
      [`GET ${BASE}/c1/images/${menu}`]: () =>
        json({
          url: "https://storage.example.com/menu.png?sig=1",
          name: "Lunch menu",
          content_type: "image/png",
          expires_at: "2026-12-29T11:00:00Z",
        }),
      [`GET ${BASE}/c1/images/s9`]: () => apiError(404, "not_found"),
    });
    const user = userEvent.setup();
    renderWithProviders(<ConversationsPage />);
    await user.click(await screen.findByRole("button", { name: /Conversation of/ }));

    const pictures = await screen.findByRole("list", { name: "Pictures" });
    const image = await within(pictures).findByRole("img", { name: "Lunch menu" });
    expect(image).toHaveAttribute("src", "https://storage.example.com/menu.png?sig=1");
    expect(within(pictures).getByRole("link", { name: "Open Lunch menu" })).toHaveAttribute(
      "target",
      "_blank",
    );
    expect(
      await within(pictures).findByText("Old map: the picture could not be loaded."),
    ).toBeInTheDocument();
  });

  it("shows how many answers were unanswered, and lets the owner write one (0037)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          conversation({
            language: "es",
            unanswered_count: 2,
            first_question: "Dime el nombre de la universidad",
          }),
        ]),
      [ONE()]: () => json(conversation({ language: "es" })),
      [MESSAGES()]: () =>
        page([
          message({ content: "dame una foto de perfil" }),
          message({ role: "assistant", content: "No lo sé.", unanswered: true }),
        ]),
      "POST /api/core/v1/knowledge-candidates": () => json({ id: "k1" }, 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<ConversationsPage />);

    const row = await screen.findByRole("button", { name: /Conversation of/ });
    expect(row).toHaveTextContent("2 unanswered");
    expect(row).toHaveTextContent("ES");
    await user.click(row);

    const answer = await screen.findByRole("listitem", { name: "Assistant" });
    expect(within(answer).getByText("Unanswered")).toBeInTheDocument();
    expect(screen.getByText(/Spanish/)).toBeInTheDocument();
    expect(within(answer).getByRole("link", { name: "Add knowledge" })).toHaveAttribute(
      "href",
      "/knowledge",
    );
    await user.click(within(answer).getByRole("button", { name: "Write an answer" }));

    const form = within(screen.getByRole("form", { name: "Write an answer" }));
    // the visitor's question is filled in
    expect(form.getByLabelText("Question")).toHaveValue("dame una foto de perfil");
    await user.type(form.getByLabelText("Answer"), "No compartimos fotos.");
    await user.click(form.getByRole("button", { name: "Send for review" }));

    expect(await screen.findByText(/Sent to Learned answers/)).toBeInTheDocument();
    expect(await backend.calls("POST /api/core/v1/knowledge-candidates")[0].json()).toEqual({
      question: "dame una foto de perfil",
      answer: "No compartimos fotos.",
    });
  });

  it("a handoff specialist sees unanswered answers but cannot write answers", async () => {
    mockFetch({
      ...sessionAs("agent"),
      [LIST]: () => page([conversation({ unanswered_count: 1 })]),
      [ONE()]: () => json(conversation()),
      [MESSAGES()]: () =>
        page([
          message(),
          message({ role: "assistant", content: "I don't know.", unanswered: true }),
        ]),
    });
    const user = userEvent.setup();
    renderWithProviders(<ConversationsPage />);

    await user.click(await screen.findByRole("button", { name: /Conversation of/ }));
    const answer = await screen.findByRole("listitem", { name: "Assistant" });
    expect(within(answer).getByText("Unanswered")).toBeInTheDocument();
    expect(within(answer).queryByRole("button", { name: "Write an answer" })).toBeNull();
  });
});
