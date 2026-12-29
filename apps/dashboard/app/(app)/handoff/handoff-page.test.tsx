/** Handoff inbox (decision 0013 part b, backend 0035). */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mergeMessages } from "@/lib/handoff";
import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { navigation, router } from "@/test/next-navigation";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import HandoffInboxPage from "./page";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

const LIST = "GET /api/core/v1/tickets";
const TYPES = "GET /api/core/v1/query-types";
const CONVERSATION = "c1";
const MESSAGES = `GET /api/chat/v1/chat/conversations/${CONVERSATION}/messages`;
const BILLING = { id: "b1", name: "Billing" };
const TICKET = {
  id: "t1",
  conversation_id: CONVERSATION,
  status: "open",
  reason: "no_good_answer",
  priority: "normal",
  assignee: null,
  query_type: BILLING,
  question: "Where is my refund?",
  summary: "Wants a refund for order 7; the knowledge has nothing on refunds.",
  suggested_reply: null,
  created_at: "2026-12-28T10:00:00Z",
  updated_at: "2026-12-28T10:00:00Z",
  resolved_at: null,
};
const MINE = { ...TICKET, status: "assigned", assignee: { id: OWNER.id, name: "Asha" } };
const page = (items: unknown[]) => json({ page: 1, page_size: 20, total: items.length, items });
const types = () =>
  json({
    items: [
      { ...BILLING, is_general: false },
      { id: "g1", name: "General", is_general: true },
    ],
  });
const message = (id: string, role: string, content: string, at: string) => ({
  id,
  conversation_id: CONVERSATION,
  role,
  content,
  sources: [],
  agent: null,
  created_at: at,
  input_type: "text",
  audio_id: null,
});

afterEach(() => {
  navigation.search = "";
  vi.useRealTimers();
});

describe("Handoff inbox", () => {
  it("lists waiting chats with their type and reason; agents start with their own", async () => {
    const backend = mockFetch({
      ...sessionAs("agent"),
      [LIST]: () => page([TICKET]),
      [TYPES]: types,
    });
    renderWithProviders(<HandoffInboxPage />);

    const row = await screen.findByRole("listitem", { name: "Where is my refund?" });
    expect(within(row).getByText("Billing")).toBeInTheDocument();
    expect(within(row).getByText("Not in the knowledge")).toBeInTheDocument();
    expect(within(row).getByText("Waiting for someone")).toBeInTheDocument();
    const query = new URL(backend.calls(LIST)[0].url).searchParams;
    expect(query.get("status")).toBe("open");
    expect(query.get("mine")).toBe("true");
  });

  it("filters by status and query type", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]), [TYPES]: types });
    const user = userEvent.setup();
    renderWithProviders(<HandoffInboxPage />);

    expect(await screen.findByText("No chat is waiting for someone. Nice.")).toBeVisible();
    expect(new URL(backend.calls(LIST)[0].url).searchParams.has("mine")).toBe(false);

    await user.click(screen.getByRole("tab", { name: "In progress" }));
    await user.selectOptions(await screen.findByLabelText("Query type"), "b1");
    await waitFor(() => {
      const query = new URL(backend.calls(LIST).at(-1)!.url).searchParams;
      expect(query.get("status")).toBe("assigned");
      expect(query.get("query_type_id")).toBe("b1");
    });
  });

  it("opens a chat from the list (?ticket=, as the bell links)", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([TICKET]), [TYPES]: types });
    const user = userEvent.setup();
    renderWithProviders(<HandoffInboxPage />);

    await user.click(await screen.findByRole("button", { name: /Where is my refund/ }));
    expect(router.replace).toHaveBeenCalledWith("/?ticket=t1");
  });

  it("shows the question, Mira's summary and the conversation; takes the chat", async () => {
    navigation.search = "ticket=t1";
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([TICKET]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t1": [() => json(TICKET), () => json(MINE)],
      [MESSAGES]: () =>
        page([
          message("m1", "user", "Where is my refund?", "2026-12-28T10:00:00Z"),
          message(
            "m2",
            "assistant",
            "I'm connecting you with our Billing team.",
            "2026-12-28T10:00:01Z",
          ),
        ]),
      "POST /api/core/v1/tickets/t1/assign": () => json(MINE),
    });
    const user = userEvent.setup();
    renderWithProviders(<HandoffInboxPage />);

    const detail = await screen.findByLabelText("Handed-over chat");
    expect(within(detail).getByRole("heading", { name: "“Where is my refund?”" })).toBeVisible();
    expect(within(detail).getByText(/Wants a refund for order 7/)).toBeVisible();
    expect(
      await within(detail).findByText("I'm connecting you with our Billing team."),
    ).toBeVisible();

    await user.click(within(detail).getByRole("button", { name: "Take this chat" }));
    expect(
      await screen.findByText("You took this chat. The visitor sees that you joined."),
    ).toBeVisible();
    expect(await backend.calls("POST /api/core/v1/tickets/t1/assign")[0].json()).toEqual({
      assignee_id: OWNER.id,
    });
    expect(await screen.findByLabelText("Your reply")).toBeInTheDocument();
  });

  it("sends a reply when the chat is yours", async () => {
    navigation.search = "ticket=t1";
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([MINE]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t1": () => json(MINE),
      [MESSAGES]: () => page([]),
      "POST /api/core/v1/tickets/t1/replies": () => json({}, 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<HandoffInboxPage />);

    await user.type(await screen.findByLabelText("Your reply"), "Your refund was sent today.");
    await user.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(backend.calls("POST /api/core/v1/tickets/t1/replies")).toHaveLength(1),
    );
    expect(await backend.calls("POST /api/core/v1/tickets/t1/replies")[0].json()).toEqual({
      message: "Your refund was sent today.",
      used_suggestion: false,
    });
    await waitFor(() => expect(screen.getByLabelText("Your reply")).toHaveValue(""));
  });

  it("resolves and offers the answer as knowledge by default", async () => {
    navigation.search = "ticket=t1";
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([MINE]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t1": () => json(MINE),
      [MESSAGES]: () => page([]),
      "POST /api/core/v1/tickets/t1/resolve": () => json({ ...MINE, status: "resolved" }),
    });
    const user = userEvent.setup();
    renderWithProviders(<HandoffInboxPage />);

    const detail = await screen.findByLabelText("Handed-over chat");
    await user.click(within(detail).getByRole("button", { name: "Resolve" }));
    const dialog = screen.getByRole("dialog", { name: "Resolve this chat?" });
    expect(within(dialog).getByLabelText(/Offer my answer as knowledge/)).toBeChecked();
    await user.click(within(dialog).getByRole("button", { name: "Resolve" }));

    expect(
      await screen.findByText("Resolved. Your answer waits in Learned answers for review."),
    ).toBeVisible();
    expect(await backend.calls("POST /api/core/v1/tickets/t1/resolve")[0].json()).toEqual({
      note: null,
      offer_as_knowledge: true,
      case_specific: false,
    });
  });

  it("an answer for this case only is not offered as knowledge", async () => {
    navigation.search = "ticket=t1";
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([MINE]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t1": () => json(MINE),
      [MESSAGES]: () => page([]),
      "POST /api/core/v1/tickets/t1/resolve": () => json({ ...MINE, status: "resolved" }),
    });
    const user = userEvent.setup();
    renderWithProviders(<HandoffInboxPage />);

    await user.click(await screen.findByRole("button", { name: "Resolve" }));
    const dialog = screen.getByRole("dialog", { name: "Resolve this chat?" });
    await user.click(within(dialog).getByLabelText(/only fits this visitor/));
    await user.click(within(dialog).getByRole("button", { name: "Resolve" }));

    await screen.findByText("Resolved. The visitor can keep asking the assistant.");
    const sent = await backend.calls("POST /api/core/v1/tickets/t1/resolve")[0].json();
    expect(sent.offer_as_knowledge).toBe(false);
    expect(sent.case_specific).toBe(true);
  });

  it("moves a chat to another type", async () => {
    navigation.search = "ticket=t1";
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([TICKET]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t1": () => json(TICKET),
      [MESSAGES]: () => page([]),
      "POST /api/core/v1/tickets/t1/query-type": () =>
        json({ ...TICKET, query_type: { id: "g1", name: "General" } }),
    });
    const user = userEvent.setup();
    renderWithProviders(<HandoffInboxPage />);

    const detail = await screen.findByLabelText("Handed-over chat");
    await user.selectOptions(await within(detail).findByLabelText("Move to"), "g1");
    await user.click(within(detail).getByRole("button", { name: "Move" }));

    expect(
      await screen.findByText(
        /Moved\. It goes to a specialist of that type who has the dashboard open/,
      ),
    ).toBeVisible();
    expect(await backend.calls("POST /api/core/v1/tickets/t1/query-type")[0].json()).toEqual({
      query_type_id: "g1",
    });
  });

  it("shows the backend's message when a chat cannot be opened", async () => {
    navigation.search = "ticket=t9";
    mockFetch({
      ...sessionAs("agent"),
      [LIST]: () => page([]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t9": () => apiError(404, "not_found"),
    });
    renderWithProviders(<HandoffInboxPage />);

    expect(await screen.findByRole("button", { name: "Back to the list" })).toBeVisible();
  });

  it("admins read the handed-over conversation (backend 0033 update)", async () => {
    navigation.search = "ticket=t1";
    const backend = mockFetch({
      ...sessionAs("admin"),
      [LIST]: () => page([TICKET]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t1": () => json(TICKET),
      [MESSAGES]: () => page([message("m1", "user", "Hello?", "2026-12-28T10:00:00Z")]),
    });
    renderWithProviders(<HandoffInboxPage />);

    const detail = await screen.findByLabelText("Handed-over chat");
    expect(await within(detail).findByText("Hello?")).toBeVisible();
    expect(backend.calls(MESSAGES).length).toBeGreaterThan(0);
  });

  it("asks only for newer messages every 5 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    navigation.search = "ticket=t1";
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([MINE]),
      [TYPES]: types,
      "GET /api/core/v1/tickets/t1": () => json(MINE),
      [MESSAGES]: [
        () => page([message("m1", "user", "Hello?", "2026-12-28T10:00:00Z")]),
        () => page([message("m2", "user", "Anyone there?", "2026-12-28T10:00:05Z")]),
      ],
    });
    renderWithProviders(<HandoffInboxPage />);

    expect(await screen.findByText("Hello?")).toBeVisible();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(await screen.findByText("Anyone there?")).toBeVisible();
    expect(screen.getByText("Hello?")).toBeVisible();
    const second = new URL(backend.calls(MESSAGES)[1].url).searchParams;
    expect(second.get("after")).toBe("2026-12-28T10:00:00Z");
  });

  it("is closed to knowledge editors and while handing over is hidden", async () => {
    mockFetch(sessionAs("knowledge_editor"));
    const { unmount } = renderWithProviders(<HandoffInboxPage />);
    expect(await screen.findByText("Your role has no access to the Handoff inbox.")).toBeVisible();
    unmount();

    mockFetch(sessionAs("owner", ["human_handoff"]));
    renderWithProviders(<HandoffInboxPage />);
    expect(await screen.findByText("Your role has no access to the Handoff inbox.")).toBeVisible();
  });
});

describe("mergeMessages", () => {
  it("adds newer messages once", () => {
    const one = message("m1", "user", "a", "2026-12-28T10:00:00Z");
    const two = message("m2", "user", "b", "2026-12-28T10:00:01Z");
    // @ts-expect-error - test messages are plain objects
    expect(mergeMessages([one], [one, two]).map((m) => m.id)).toEqual(["m1", "m2"]);
  });
});
