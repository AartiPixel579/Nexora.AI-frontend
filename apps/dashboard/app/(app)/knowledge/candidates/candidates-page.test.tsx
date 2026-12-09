/** Learned answers (F07): list, filter, edit, approve, reject, personal data, roles. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import CandidatesPage from "./page";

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
      ...sessionAs("knowledge_editor"),
      [LIST]: () => page([candidate()]),
    });
    renderWithProviders(<CandidatesPage />);

    const item = await openCandidate();
    expect(
      item.getByText("Open Settings, choose Security and click Reset password."),
    ).toBeVisible();
    expect(item.getByText("Waiting for review")).toBeVisible();
    expect(item.getByRole("button", { name: "Approve" })).toBeEnabled();
    expect(item.getByRole("button", { name: "Reject" })).toBeEnabled();
    expect(new URL(backend.calls(LIST)[0].url).searchParams.get("status")).toBe("pending");
  });

  it("filters by status, and All sends no status", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: (request) =>
        page(new URL(request.url).searchParams.get("status") === "approved" ? [APPROVED] : []),
    });
    const user = userEvent.setup();
    renderWithProviders(<CandidatesPage />);

    expect(await screen.findByText("No answers here.")).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Status"), "approved");

    const item = await openCandidate();
    expect(item.getByText("Added to knowledge")).toBeVisible();
    expect(item.getByText(/Approved by Asha on .* · Note: Good one/)).toBeVisible();
    expect(item.getByRole("link", { name: "See it in Knowledge" })).toHaveAttribute(
      "href",
      "/knowledge",
    );
    expect(item.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Status"), "All");
    await waitFor(() => expect(backend.calls(LIST)).toHaveLength(3));
    expect(new URL(backend.calls(LIST)[2].url).searchParams.has("status")).toBe(false);
  });

  it("approves with an optional note; the source list is refreshed too", async () => {
    const backend = mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: [() => page([candidate()]), () => page([])],
      [`POST ${ONE}/approve`]: () => json(APPROVED),
    });
    const user = userEvent.setup();
    renderWithProviders(<CandidatesPage />);

    await user.click((await openCandidate()).getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog", { name: /add this answer/i });
    expect(dialog).toHaveTextContent("every end user");
    await user.type(within(dialog).getByLabelText("Note (optional)"), "Good one");
    await user.click(within(dialog).getByRole("button", { name: "Approve" }));

    const done = await screen.findByText(/was added to Knowledge/);
    expect(done).toHaveTextContent('"How do I reset my password?" was added to Knowledge.');
    expect(within(done).getByRole("link", { name: "Open Knowledge" })).toHaveAttribute(
      "href",
      "/knowledge",
    );
    expect(await backend.calls(`POST ${ONE}/approve`)[0].json()).toEqual({ note: "Good one" });
    expect(await screen.findByText("No answers here.")).toBeVisible();
  });

  it("rejects without a note (an empty body)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([candidate()]), () => page([])],
      [`POST ${ONE}/reject`]: () => json(candidate({ status: "rejected" })),
    });
    const user = userEvent.setup();
    renderWithProviders(<CandidatesPage />);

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
      ...sessionAs("knowledge_editor"),
      [LIST]: [() => page([personal]), () => page([clean])],
      [`PATCH ${ONE}`]: () => json(clean),
    });
    const user = userEvent.setup();
    renderWithProviders(<CandidatesPage />);

    let item = await openCandidate();
    expect(item.getByRole("note")).toHaveTextContent("Contains personal data: a phone number.");
    expect(item.getByRole("button", { name: "Approve" })).toBeDisabled();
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
    await waitFor(() => expect(item.getByRole("button", { name: "Approve" })).toBeEnabled());
    expect(item.queryByRole("note")).not.toBeInTheDocument();
  });

  it("asks for a question when there is none", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([candidate({ question: "" })]) });
    renderWithProviders(<CandidatesPage />);

    const item = await openCandidate("Answer without a question");
    expect(item.getByText(/No question yet/)).toBeVisible();
    expect(item.getByRole("button", { name: "Approve" })).toBeDisabled();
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
    renderWithProviders(<CandidatesPage />);

    await user.click((await openCandidate()).getByRole("button", { name: "Approve" }));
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
    renderWithProviders(<CandidatesPage />);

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
    renderWithProviders(<CandidatesPage />);

    const item = await openCandidate();
    await user.click(item.getByRole("button", { name: "Edit" }));
    await user.type(item.getByLabelText("Question"), " now");
    await user.click(item.getByRole("button", { name: "Save changes" }));

    expect(await item.findByRole("alert")).toHaveTextContent("at least 1 character");
  });

  it("Save is disabled until something changed, and never with an empty field", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([candidate()]) });
    const user = userEvent.setup();
    renderWithProviders(<CandidatesPage />);

    const item = await openCandidate();
    await user.click(item.getByRole("button", { name: "Edit" }));
    const save = item.getByRole("button", { name: "Save changes" });
    expect(save).toBeDisabled();
    await user.clear(item.getByLabelText("Question"));
    expect(save).toBeDisabled();
    await user.type(item.getByLabelText("Question"), "How can I change my password?");
    expect(save).toBeEnabled();
  });

  it.each(["agent", "viewer"] as const)("a %s has no access", async (role) => {
    const backend = mockFetch(sessionAs(role));
    renderWithProviders(<CandidatesPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your role has no access to learned answers.",
    );
    expect(backend.keys()).not.toContain(LIST);
  });
});
