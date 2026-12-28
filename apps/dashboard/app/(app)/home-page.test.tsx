/** Dashboard home (mockup, decision 0010): real numbers, and only links this role may open. */
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";
import { SETTINGS, renderWithProviders, sessionAs } from "@/test/render";

import HomePage from "./page";

type Role = Parameters<typeof sessionAs>[0];

const COUNTS: Record<string, number> = { ready: 2, failed: 1, pending: 0 };
const SUMMARY = {
  messages: 19,
  conversations: 3,
  llm_tokens: 0,
  avg_response_time_ms: 5400,
  unanswered_questions: 2,
  escalations: 0,
};
const QUESTION = {
  question: "Give me the LinkedIn profile",
  count: 2,
  last_asked_at: "2026-12-23T09:28:00Z",
};

function renderAs(role: Role, { keys = 1, hidden = [] as string[] } = {}) {
  const backend = mockFetch({
    ...sessionAs(role, hidden as Parameters<typeof sessionAs>[1]),
    "GET /api/core/v1/tenant/settings": () => json({ ...SETTINGS, version: 2 }),
    "GET /api/core/v1/knowledge-sources": (request) => {
      const status = new URL(request.url).searchParams.get("status") ?? "";
      return json({ page: 1, page_size: 1, total: COUNTS[status] ?? 0, items: [] });
    },
    "GET /api/core/v1/knowledge-candidates": () =>
      json({ page: 1, page_size: 1, total: 4, items: [] }),
    "GET /api/core/v1/api-keys": () => json({ page: 1, page_size: 20, total: keys, items: [] }),
    "GET /api/core/v1/analytics/summary": () => json(SUMMARY),
    "GET /api/core/v1/analytics/unanswered-questions": () =>
      json({ page: 1, page_size: 20, total: 1, items: [QUESTION] }),
  });
  renderWithProviders(<HomePage />);
  return backend;
}

describe("home page", () => {
  it("greets with the first name and the chatbot's languages", async () => {
    renderAs("owner");

    expect(await screen.findByRole("heading", { level: 1, name: /, Asha$/ })).toBeInTheDocument();
    expect(
      await screen.findByText(/answers your visitors in \d+ languages?\./),
    ).toBeInTheDocument();
  });

  it("owner: setup steps ticked from real data", async () => {
    renderAs("owner", { keys: 0 });

    const setup = await screen.findByRole("region", { name: "Setup" });
    expect(await within(setup).findByText("3 of 4 done")).toBeInTheDocument();
    expect(within(setup).getByRole("link", { name: /Brand it \(done\)/ })).toBeInTheDocument();
    expect(within(setup).getByRole("link", { name: /Add knowledge \(done\)/ })).toHaveTextContent(
      "2 sources ready",
    );
    expect(within(setup).getByRole("link", { name: /Install \(to do\)/ })).toHaveAttribute(
      "href",
      "/settings/api-keys",
    );
    expect(within(setup).getByRole("link", { name: /Test it \(done\)/ })).toBeInTheDocument();
  });

  it("owner: status cards and the questions it could not answer", async () => {
    renderAs("owner");

    const status = await screen.findByRole("region", { name: "Status" });
    expect(await within(status).findByText("2 ready")).toBeInTheDocument();
    expect(await within(status).findByRole("link", { name: "1 failed: see why" })).toHaveAttribute(
      "href",
      "/knowledge?status=failed",
    );
    expect(within(status).getByText("Learned answers to review")).toBeInTheDocument();
    expect(await screen.findByText(/Give me the LinkedIn profile/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Install on your website" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Live preview" })).toBeInTheDocument();
  });

  it("knowledge editor: no Install, no Branding, no analytics", async () => {
    const backend = renderAs("knowledge_editor");

    expect(await screen.findByRole("link", { name: "Add knowledge" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Install/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Brand/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Live preview" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Setup" })).not.toBeInTheDocument(); // 1 step
    expect(backend.calls("GET /api/core/v1/api-keys")).toHaveLength(0);
    expect(backend.calls("GET /api/core/v1/analytics/summary")).toHaveLength(0);
  });

  it("hidden learned answers (decision 0031): no review card", async () => {
    renderAs("owner", { hidden: ["learned_answers"] });

    expect(await screen.findByText(/Give me the LinkedIn profile/)).toBeInTheDocument();
    expect(screen.queryByText("Learned answers to review")).not.toBeInTheDocument();
  });
});
