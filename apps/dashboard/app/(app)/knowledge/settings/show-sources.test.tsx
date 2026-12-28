/** Knowledge > Settings (moved out of Branding, decision 0011) > Sources in the chat: show_sources, off by default, owner only (0032). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { SETTINGS, renderWithProviders, sessionAs } from "@/test/render";

import KnowledgeSettingsPage from "./page";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

const CURRENT = "GET /api/core/v1/tenant/settings";
const HISTORY = "GET /api/core/v1/tenant/settings/versions";
const PATCH = "PATCH /api/core/v1/tenant/settings";
const NOW = { ...SETTINGS, version: 3 };
const noHistory = () => json({ page: 1, page_size: 20, total: 0, items: [] });

async function sourcesForm() {
  return within(await screen.findByRole("form", { name: "Sources in the chat" }));
}

describe("Sources in the chat", () => {
  it("lets the owner switch the sources on, and sends only that", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: noHistory,
      [PATCH]: () => json({ ...NOW, version: 4, show_sources: true }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await sourcesForm();

    const box = form.getByRole("checkbox", { name: "Show sources under answers" });
    expect(box).not.toBeChecked(); // off by default
    const save = form.getByRole("button", { name: "Save sources setting" });
    expect(save).toBeDisabled(); // nothing changed yet

    await user.click(box);
    await user.click(save);

    await waitFor(() => expect(backend.calls(PATCH)).toHaveLength(1));
    expect(await backend.calls(PATCH)[0].json()).toEqual({
      expected_version: 3,
      show_sources: true,
    });
    expect(await screen.findByText("Saved (version 4).")).toBeInTheDocument();
  });

  it("lets the owner switch them off again", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json({ ...NOW, show_sources: true }),
      [HISTORY]: noHistory,
      [PATCH]: () => json({ ...NOW, version: 4, show_sources: false }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await sourcesForm();

    const box = form.getByRole("checkbox", { name: "Show sources under answers" });
    expect(box).toBeChecked();
    await user.click(box);
    await user.click(form.getByRole("button", { name: "Save sources setting" }));

    await waitFor(() => expect(backend.calls(PATCH)).toHaveLength(1));
    expect(await backend.calls(PATCH)[0].json()).toEqual({
      expected_version: 3,
      show_sources: false,
    });
  });

  it.each(["admin", "knowledge_editor"] as const)("shows a %s the choice only", async (role) => {
    mockFetch({
      ...sessionAs(role),
      [CURRENT]: () => json({ ...NOW, show_sources: true }),
      [HISTORY]: noHistory,
    });
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await sourcesForm();

    await waitFor(() =>
      expect(form.getByText("Only the owner can change this.")).toBeInTheDocument(),
    );
    const box = form.getByRole("checkbox", { name: "Show sources under answers" });
    expect(box).toBeChecked();
    expect(box).toBeDisabled();
    expect(form.queryByRole("button", { name: "Save sources setting" })).toBeNull();
  });

  it("offers the latest version after someone else saved", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: noHistory,
      [PATCH]: () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await sourcesForm();

    await user.click(form.getByRole("checkbox", { name: "Show sources under answers" }));
    await user.click(form.getByRole("button", { name: "Save sources setting" }));

    expect(await form.findByRole("button", { name: "Load the latest version" })).toBeVisible();
  });
});
