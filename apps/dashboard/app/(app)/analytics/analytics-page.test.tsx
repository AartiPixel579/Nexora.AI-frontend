/** Analytics (F11): the numbers on the page are the analytics API's numbers. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import AnalyticsPage from "./page";

const USAGE = "GET /api/core/v1/usage";
const SUMMARY = "GET /api/core/v1/analytics/summary";
const UNANSWERED = "GET /api/core/v1/analytics/unanswered-questions";

function usage(messages: { limit: number | null; used: number }, plan = "starter") {
  return {
    plan,
    period_start: "2026-12-01T00:00:00Z",
    period_end: "2027-01-01T00:00:00Z",
    metrics: [
      {
        metric: "messages",
        ...messages,
        remaining: messages.limit === null ? null : messages.limit - messages.used,
      },
      { metric: "llm_tokens", limit: null, used: 1234567, remaining: null },
    ],
  };
}

const SUMMARY_DATA = {
  messages: 3210,
  conversations: 845,
  llm_tokens: 1234567,
  avg_response_time_ms: 1840,
  unanswered_questions: 37,
  escalations: 12,
};

const questions = (items: unknown[], total = items.length) =>
  json({ page: 1, page_size: 20, total, items });

function backendWith(overrides: Record<string, () => Response> = {}) {
  return mockFetch({
    ...sessionAs("owner"),
    [USAGE]: () => json(usage({ limit: 5000, used: 3210 })),
    [SUMMARY]: () => json(SUMMARY_DATA),
    [UNANSWERED]: () =>
      questions([
        { question: "Do you deliver to Pune?", count: 9, last_asked_at: "2026-12-15T08:00:00Z" },
        { question: "Can I pay cash?", count: 3, last_asked_at: "2026-12-14T08:00:00Z" },
        {
          question: "Is there a student discount?",
          count: 1,
          last_asked_at: "2026-12-10T08:00:00Z",
        },
      ]),
    ...overrides,
  });
}

const tile = (label: string) => screen.getByRole("group", { name: label });

describe("Analytics page", () => {
  it("shows exactly the API's totals", async () => {
    backendWith();
    renderWithProviders(<AnalyticsPage />);

    await screen.findByRole("group", { name: "Messages" });
    expect(tile("Messages")).toHaveTextContent("3,210");
    expect(tile("Conversations")).toHaveTextContent("845");
    expect(tile("AI tokens")).toHaveTextContent("1,234,567");
    expect(tile("Average answer time")).toHaveTextContent("1.8 s");
    expect(tile("Unanswered questions")).toHaveTextContent("37");
    expect(tile("Handed to a person")).toHaveTextContent("12");
  });

  it("shows the plan's message limit for this month as a bar", async () => {
    backendWith();
    renderWithProviders(<AnalyticsPage />);

    const bar = await screen.findByRole("progressbar", { name: "Messages used this month" });
    expect(bar).toHaveAttribute("value", "3210");
    expect(bar).toHaveAttribute("max", "5000");
    expect(screen.getByText(/of 5,000 messages/)).toBeInTheDocument();
    expect(screen.getByText(/Plan:/)).toHaveTextContent("Plan: Starter");
    expect(screen.getByText(/AI tokens used this month/)).toHaveTextContent("1,234,567");
    expect(screen.queryByText(/Over 80%/)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("warns at 80% of the limit", async () => {
    backendWith({ [USAGE]: () => json(usage({ limit: 5000, used: 4100 })) });
    renderWithProviders(<AnalyticsPage />);

    expect(await screen.findByText(/Over 80% of this month's messages are used/)).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says the chatbot stops answering when the limit is reached", async () => {
    backendWith({ [USAGE]: () => json(usage({ limit: 500, used: 500 }, "free")) });
    renderWithProviders(<AnalyticsPage />);

    const bar = await screen.findByRole("progressbar", { name: "Messages used this month" });
    expect(bar).toHaveAttribute("value", "500");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The limit is reached: the chatbot does not answer new messages",
    );
  });

  it("shows unlimited plans without a bar", async () => {
    backendWith({ [USAGE]: () => json(usage({ limit: null, used: 80000 }, "enterprise")) });
    renderWithProviders(<AnalyticsPage />);

    expect(await screen.findByText(/Unlimited on this plan/)).toHaveTextContent(
      "80,000 messages this month",
    );
    expect(
      screen.queryByRole("progressbar", { name: "Messages used this month" }),
    ).not.toBeInTheDocument();
  });

  it("asks for this month first, and for the chosen period after a change", async () => {
    const backend = backendWith();
    const user = userEvent.setup();
    renderWithProviders(<AnalyticsPage />);
    await screen.findByRole("group", { name: "Messages" });

    const first = new URL(backend.calls(SUMMARY)[0].url).searchParams;
    expect(first.get("from")).toMatch(/^\d{4}-\d{2}-01T00:00:00\.000Z$/);
    expect(first.get("to")).toBeNull();

    await user.selectOptions(screen.getByLabelText("Period"), "Last month");

    await waitFor(() => expect(backend.calls(SUMMARY)).toHaveLength(2));
    const second = new URL(backend.calls(SUMMARY)[1].url).searchParams;
    expect(second.get("from")).toMatch(/^\d{4}-\d{2}-01T00:00:00\.000Z$/);
    expect(second.get("to")).toBe(first.get("from")); // last month ends where this month starts
    await waitFor(() => expect(backend.calls(UNANSWERED)).toHaveLength(2));
    const list = new URL(backend.calls(UNANSWERED)[1].url).searchParams;
    expect(list.get("to")).toBe(first.get("from"));
    expect(list.get("page")).toBe("1");
  });

  it("lists unanswered questions, most frequent first, with how often they were asked", async () => {
    backendWith();
    renderWithProviders(<AnalyticsPage />);

    const rows = await screen.findAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual([
      "Do you deliver to Pune?",
      "Can I pay cash?",
      "Is there a student discount?",
    ]);
    expect(within(rows[0]).getByText("Asked 9 times")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Asked 1 time")).toBeInTheDocument();
  });

  it("pages through many unanswered questions", async () => {
    const backend = backendWith({
      [UNANSWERED]: () =>
        questions(
          [{ question: "Q1", count: 2, last_asked_at: "2026-12-15T08:00:00Z" }],
          45, // 3 pages of 20
        ),
    });
    const user = userEvent.setup();
    renderWithProviders(<AnalyticsPage />);

    await screen.findByText("Page 1 of 3");
    await user.click(screen.getByRole("button", { name: "Next" }));

    await waitFor(() => expect(backend.calls(UNANSWERED)).toHaveLength(2));
    expect(new URL(backend.calls(UNANSWERED)[1].url).searchParams.get("page")).toBe("2");
  });

  it("says so when nothing went unanswered, and shows a dash before any answer time", async () => {
    backendWith({
      [SUMMARY]: () =>
        json({
          ...SUMMARY_DATA,
          messages: 0,
          conversations: 0,
          llm_tokens: 0,
          avg_response_time_ms: null,
          unanswered_questions: 0,
          escalations: 0,
        }),
      [UNANSWERED]: () => questions([]),
    });
    renderWithProviders(<AnalyticsPage />);

    expect(await screen.findByText(/No unanswered questions in this period/)).toBeVisible();
    expect(tile("Average answer time")).toHaveTextContent("—");
    expect(tile("Messages")).toHaveTextContent("0");
  });

  it("shows the backend's message when a call fails", async () => {
    backendWith({ [SUMMARY]: () => apiError(500, "internal_error") });
    renderWithProviders(<AnalyticsPage />);

    expect(
      await screen.findByText("The server is not reachable right now. Try again soon."),
    ).toBeVisible();
    expect(screen.queryByRole("group", { name: "Messages" })).not.toBeInTheDocument();
  });

  it.each(["admin", "viewer"] as const)("is open to a %s", async (role) => {
    mockFetch({
      ...sessionAs(role),
      [USAGE]: () => json(usage({ limit: 5000, used: 10 })),
      [SUMMARY]: () => json(SUMMARY_DATA),
      [UNANSWERED]: () => questions([]),
    });
    renderWithProviders(<AnalyticsPage />);

    expect(await screen.findByRole("group", { name: "Messages" })).toHaveTextContent("3,210");
  });

  it.each(["knowledge_editor", "agent"] as const)(
    "is closed to a %s (and calls nothing)",
    async (role) => {
      const backend = mockFetch(sessionAs(role));
      renderWithProviders(<AnalyticsPage />);

      expect(await screen.findByText("Your role has no access to analytics.")).toBeVisible();
      expect(backend.calls(SUMMARY)).toHaveLength(0);
      expect(backend.calls(USAGE)).toHaveLength(0);
    },
  );
});
