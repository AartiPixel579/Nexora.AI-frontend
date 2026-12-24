/** Dashboard home: every link on it opens a page this role may see. */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";
import { SETTINGS, renderWithProviders, sessionAs } from "@/test/render";

import HomePage from "./page";

type Role = Parameters<typeof sessionAs>[0];

function renderAs(role: Role) {
  mockFetch({
    ...sessionAs(role),
    "GET /api/core/v1/tenant/settings": () => json(SETTINGS),
    "GET /api/core/v1/knowledge-sources": () =>
      json({ page: 1, page_size: 1, total: 0, items: [] }),
    "GET /api/core/v1/knowledge-candidates": () =>
      json({ page: 1, page_size: 1, total: 0, items: [] }),
    "GET /api/core/v1/api-keys": () => json({ page: 1, page_size: 20, total: 0, items: [] }),
    "GET /api/core/health/": () => json({ status: "ok" }),
  });
  renderWithProviders(<HomePage />);
}

describe("home page", () => {
  it("owner: workflow steps and conversations", async () => {
    renderAs("owner");
    expect(await screen.findByRole("link", { name: /Deploy Anywhere/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Connect Knowledge/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View Conversations" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Brand & Review/ })).toBeInTheDocument();
  });

  it("knowledge editor: no API keys step and no conversations", async () => {
    renderAs("knowledge_editor");
    expect(await screen.findByRole("link", { name: /Connect Knowledge/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Deploy Anywhere/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View Conversations" })).not.toBeInTheDocument();
    // no Branding for knowledge editors (2026-12-24)
    expect(
      screen.queryByRole("link", { name: /Customize|View Assistant/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Brand/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Your chatbot")).not.toBeInTheDocument();
  });

  it("agent: conversations, but no knowledge or API keys steps", async () => {
    renderAs("agent");
    expect(await screen.findByRole("link", { name: "View Conversations" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Connect Knowledge/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Deploy Anywhere/ })).not.toBeInTheDocument();
  });
});
