/** Learned answers (F07, decision 0012): tabs, cards, edit, approve, reject, personal data, roles. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import LearnedAnswersPage from "./page";

const LIST = "GET /api/core/v1/knowledge-candidates";
const ONE = "/api/core/v1/knowledge-candidates/c1";

function candidate(overrides: Record<string, unknown> = {}) {
  return {
    id: "c1",
    ticket_id: "t1",
    conversation_id: "conv-1",
    question: "How do I reset my password?",
    answer: "Open Settings, choose Security and click Reset password.",
    status: "pending",
    contains_personal_data: false,
    personal_data_types: [],
    review_note: null,
    knowledge_source_id: null,
    created_at: "2026-12-08T10:00:00Z",
    query_type: null,
    answered_by: null,
    reviewed_by: null,
    reviewed_at: null,
    ...overrides,
  };
}
const page = (items: unknown[], total = items.length) =>
  json({ page: 1, page_size: 20, total, items });

const APPROVED = candidate({
  status: "approved",
  knowledge_source_id: "s1",
  reviewed_by: { id: OWNER.id, name: OWNER.name },
  reviewed_at: "2026-12-08T11:00:00Z",
  review_note: "Good one",
});

async function openCandidate(name: string | RegExp = "How do I reset my password?") {
  return within(await screen.findByRole("listitem", { name }));
}

describe("Learned answers page", () => {
  it("shows pending answers first, with question, answer and actions", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([candidate()]),
    });
    renderWithProviders(<LearnedAnswersPage />);

    const item = await openCandidate();
    expect(
      item.getByText("Open Settings, choose Security and click Reset password."),
    ).toBeVisible();
    expect(screen.getByRole("tab", { name: "Waiting for review · 1" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(item.getByRole("button", { name: "Approve and add to knowledge" })).toBeEnabled();
    expect(item.getByRole("button", { name: "Reject" })).toBeEnabled();
    expect(new URL(backend.calls(LIST)[0].url).searchParams.get("status")).toBe("pending");
  });

  it("switches between Waiting for review, Approved and Rejected", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: (request) =>
        page(new URL(request.url).searchParams.get("status") === "approved" ? [APPROVED] : []),
    });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    expect(
      await screen.findByText(
        "When your team answers a handed-off question, it shows up here for review.",
      ),
    ).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Approved" }));

    const item = await openCandidate();
    expect(item.getByText("Added to knowledge")).toBeVisible();
    expect(item.getByText(/Approved by Asha on .* · Note: Good one/)).toBeVisible();
    expect(item.getByRole("link", { name: "See it in Knowledge" })).toHaveAttribute(
      "href",
      "/knowledge",
    );
    expect(
      item.queryByRole("button", { name: "Approve and add to knowledge" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Rejected" }));
    expect(await screen.findByText("No rejected answers.")).toBeVisible();
    const asked = backend.calls(LIST).map((call) => new URL(call.url).searchParams.get("status"));
    expect(asked).toContain("rejected");
  });

  it("approves with an optional note; the source list is refreshed too", async () => {
    const backend = mockFetch({
      ...sessionAs("admin"),
      [LIST]: [() => page([candidate()]), () => page([])],
      [`POST ${ONE}/approve`]: () => json(APPROVED),
    });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    await user.click(
      (await openCandidate()).getByRole("button", { name: "Approve and add to knowledge" }),
    );
    const dialog = screen.getByRole("dialog", { name: /add this answer/i });
    expect(dialog).toHaveTextContent("every visitor");
    await user.type(within(dialog).getByLabelText("Note (optional)"), "Good one");
    await user.click(within(dialog).getByRole("button", { name: "Approve" }));

    const done = await screen.findByText(/was added to Knowledge/);
    expect(done).toHaveTextContent('"How do I reset my password?" was added to Knowledge.');
    expect(within(done).getByRole("link", { name: "Open Knowledge" })).toHaveAttribute(
      "href",
      "/knowledge",
    );
    expect(await backend.calls(`POST ${ONE}/approve`)[0].json()).toEqual({ note: "Good one" });
    expect(
      await screen.findByText(
        "When your team answers a handed-off question, it shows up here for review.",
      ),
    ).toBeVisible();
  });

  it("rejects without a note (an empty body)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([candidate()]), () => page([])],
      [`POST ${ONE}/reject`]: () => json(candidate({ status: "rejected" })),
    });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    await user.click((await openCandidate()).getByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("dialog", { name: "Reject this answer?" });
    await user.click(within(dialog).getByRole("button", { name: "Reject" }));

    expect(
      await screen.findByText('"How do I reset my password?" was rejected.'),
    ).toBeInTheDocument();
    expect(await backend.calls(`POST ${ONE}/reject`)[0].json()).toEqual({});
  });

  it("cannot approve while personal data is in it; editing it out unlocks approve", async () => {
    const personal = candidate({
      answer: "Call <PHONE_NUMBER_1> for a refund.",
      contains_personal_data: true,
      personal_data_types: ["PHONE_NUMBER"],
    });
    const clean = candidate({ answer: "Call our helpline for a refund." });
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([personal]), () => page([clean])],
      [`PATCH ${ONE}`]: () => json(clean),
    });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    let item = await openCandidate();
    expect(item.getByRole("note")).toHaveTextContent("Contains personal data: a phone number.");
    expect(item.getByRole("button", { name: "Approve and add to knowledge" })).toBeDisabled();
    expect(item.getByText("Before approving: Remove the personal data first.")).toBeVisible();

    await user.click(item.getByRole("button", { name: "Edit" }));
    const answer = item.getByLabelText("Answer");
    await user.clear(answer);
    await user.type(answer, "Call our helpline for a refund.");
    await user.click(item.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Saved.")).toBeVisible();
    // Only the changed field is sent
    expect(await backend.calls(`PATCH ${ONE}`)[0].json()).toEqual({
      answer: "Call our helpline for a refund.",
    });
    item = await openCandidate();
    await waitFor(() =>
      expect(item.getByRole("button", { name: "Approve and add to knowledge" })).toBeEnabled(),
    );
    expect(item.queryByRole("note")).not.toBeInTheDocument();
  });

  it("asks for a question when there is none", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([candidate({ question: "" })]) });
    renderWithProviders(<LearnedAnswersPage />);

    const item = await openCandidate("Answer without a question");
    expect(item.getByText(/No question yet/)).toBeVisible();
    expect(item.getByRole("button", { name: "Approve and add to knowledge" })).toBeDisabled();
    expect(item.getByText("Before approving: Write the question first.")).toBeVisible();
  });

  it("shows the backend's message when it still finds personal data (422)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([candidate()]),
      [`POST ${ONE}/approve`]: () =>
        apiError(422, "personal_data_detected", { personal_data_types: ["PERSON"] }),
    });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    await user.click(
      (await openCandidate()).getByRole("button", { name: "Approve and add to knowledge" }),
    );
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Approve" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("personal_data_detected message");
  });

  it("explains a conflict (someone else reviewed it first) and reloads", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([candidate()]), () => page([])],
      [`POST ${ONE}/reject`]: () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    await user.click((await openCandidate()).getByRole("button", { name: "Reject" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Reject" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/already reviewed or changed/);
    await waitFor(() => expect(backend.calls(LIST)).toHaveLength(2));
  });

  it("shows a field error from the backend while editing", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([candidate()]),
      [`PATCH ${ONE}`]: () =>
        apiError(400, "validation_error", {
          question: ["Ensure this field has at least 1 character."],
        }),
    });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    const item = await openCandidate();
    await user.click(item.getByRole("button", { name: "Edit" }));
    await user.type(item.getByLabelText("Question"), " now");
    await user.click(item.getByRole("button", { name: "Save changes" }));

    expect(await item.findByRole("alert")).toHaveTextContent("at least 1 character");
  });

  it("Save is disabled until something changed, and never with an empty field", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([candidate()]) });
    const user = userEvent.setup();
    renderWithProviders(<LearnedAnswersPage />);

    const item = await openCandidate();
    await user.click(item.getByRole("button", { name: "Edit" }));
    const save = item.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    await user.clear(item.getByLabelText("Question"));
    expect(save).toBeDisabled();
    await user.type(item.getByLabelText("Question"), "How can I change my password?");
    expect(save).toBeEnabled();
  });

  it("shows the query type and who answered, and explains the loop (mockup)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          candidate({
            query_type: { id: "q1", name: "Technical" },
            answered_by: { id: "u9", name: "Ritesh Kumar" },
          }),
        ]),
    });
    renderWithProviders(<LearnedAnswersPage />);

    const item = await openCandidate();
    expect(item.getByText("Technical")).toBeVisible();
    expect(item.getByText(/^Answered by Ritesh Kumar · /)).toBeVisible();
    const loop = screen.getByRole("list", { name: "How learned answers work" });
    expect(within(loop).getAllByRole("listitem")).toHaveLength(4);
    expect(within(loop).getByText("You review it here")).toBeVisible();
  });

  it("older answers without a name show only the date", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([candidate()]) });
    renderWithProviders(<LearnedAnswersPage />);

    const item = await openCandidate();
    expect(item.queryByText(/Answered by/)).not.toBeInTheDocument();
  });

  it("a knowledge editor edits but does not approve or reject (backend 0013 update)", async () => {
    mockFetch({ ...sessionAs("knowledge_editor"), [LIST]: () => page([candidate()]) });
    renderWithProviders(<LearnedAnswersPage />);

    const item = await openCandidate();
    expect(item.getByRole("button", { name: "Edit" })).toBeEnabled();
    expect(item.queryByRole("button", { name: "Approve and add to knowledge" })).toBeNull();
    expect(item.queryByRole("button", { name: "Reject" })).toBeNull();
    expect(item.getByText("An owner or admin approves it into Knowledge.")).toBeVisible();
  });

  it.each(["agent", "viewer"] as const)("a %s has no access", async (role) => {
    const backend = mockFetch(sessionAs(role));
    renderWithProviders(<LearnedAnswersPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your role has no access to learned answers.",
    );
    expect(backend.keys()).not.toContain(LIST);
  });

  describe("Unanswered questions (backend 0037)", () => {
    const UNANSWERED = "GET /api/core/v1/analytics/unanswered-questions";
    const WRITE = "POST /api/core/v1/knowledge-candidates";
    const unansweredPage = (items: Record<string, unknown>[]) =>
      json({ page: 1, page_size: 20, total: items.length, items });
    const asked = (question: string, learned_answer: unknown = null, count = 3) => ({
      question,
      count,
      last_asked_at: "2026-12-23T09:00:00Z",
      learned_answer,
    });

    it("lists them with how often they were asked and what is already answered", async () => {
      mockFetch({
        ...sessionAs("knowledge_editor"),
        [LIST]: () => page([]),
        [UNANSWERED]: () =>
          unansweredPage([
            asked("Do you ship to Nepal?"),
            asked("Is it free?", { id: "k1", status: "pending" }, 1),
            asked("Open on Sunday?", { id: "k2", status: "approved" }),
          ]),
      });
      const user = userEvent.setup();
      renderWithProviders(<LearnedAnswersPage />);

      const tabNames = (await screen.findAllByRole("tab")).map((tab) => tab.textContent);
      expect(tabNames[1]).toMatch(/^Unanswered questions/);
      await user.click(await screen.findByRole("tab", { name: "Unanswered questions · 3" }));

      const nepal = within(await screen.findByRole("listitem", { name: "Do you ship to Nepal?" }));
      expect(nepal.getByText(/^Asked 3 times · last/)).toBeInTheDocument();
      expect(nepal.getByRole("button", { name: "Write an answer" })).toBeEnabled();
      const free = within(screen.getByRole("listitem", { name: "Is it free?" }));
      expect(free.getByText("Answer waiting for review")).toBeInTheDocument();
      expect(free.getByText(/^Asked 1 time · last/)).toBeInTheDocument();
      expect(free.queryByRole("button", { name: "Write an answer" })).toBeNull();
      const sunday = within(screen.getByRole("listitem", { name: "Open on Sunday?" }));
      expect(sunday.getByText("Answered")).toBeInTheDocument();
    });

    it("writes an answer that then waits for review", async () => {
      const backend = mockFetch({
        ...sessionAs("owner"),
        [LIST]: () => page([]),
        [UNANSWERED]: [
          () => unansweredPage([asked("Do you ship to Nepal?")]),
          () => unansweredPage([asked("Do you ship to Nepal?", { id: "k9", status: "pending" })]),
        ],
        [WRITE]: () => json(candidate({ id: "k9", origin: "written" }), 201),
      });
      const user = userEvent.setup();
      renderWithProviders(<LearnedAnswersPage />);
      await user.click(await screen.findByRole("tab", { name: /^Unanswered questions/ }));

      const item = within(await screen.findByRole("listitem", { name: "Do you ship to Nepal?" }));
      await user.click(item.getByRole("button", { name: "Write an answer" }));
      const form = within(screen.getByRole("form", { name: "Write an answer" }));
      expect(form.getByLabelText("Question")).toHaveValue("Do you ship to Nepal?");
      expect(form.getByRole("button", { name: "Send for review" })).toBeDisabled();
      await user.type(form.getByLabelText("Answer"), "Yes, in about 5 days.");
      await user.click(form.getByRole("button", { name: "Send for review" }));

      expect(
        await screen.findByText(/Your answer to .Do you ship to Nepal\?. is waiting for review./),
      ).toBeInTheDocument();
      expect(await backend.calls(WRITE)[0].json()).toEqual({
        question: "Do you ship to Nepal?",
        answer: "Yes, in about 5 days.",
      });
      expect(await screen.findByText("Answer waiting for review")).toBeInTheDocument();
    });

    it("explains when an answer to the same question is already waiting (409)", async () => {
      mockFetch({
        ...sessionAs("owner"),
        [LIST]: () => page([]),
        [UNANSWERED]: () => unansweredPage([asked("Do you ship to Nepal?")]),
        [WRITE]: () => apiError(409, "conflict"),
      });
      const user = userEvent.setup();
      renderWithProviders(<LearnedAnswersPage />);
      await user.click(await screen.findByRole("tab", { name: /^Unanswered questions/ }));
      const item = within(await screen.findByRole("listitem", { name: "Do you ship to Nepal?" }));
      await user.click(item.getByRole("button", { name: "Write an answer" }));
      const form = within(screen.getByRole("form", { name: "Write an answer" }));
      await user.type(form.getByLabelText("Answer"), "Yes.");
      await user.click(form.getByRole("button", { name: "Send for review" }));

      expect(await form.findByText(/already waiting for review/)).toBeInTheDocument();
    });
  });
});
