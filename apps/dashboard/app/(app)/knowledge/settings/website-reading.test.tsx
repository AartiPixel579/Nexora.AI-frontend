/** Knowledge > Settings (moved out of Branding, decision 0011) > Website reading: depth 2-10, pages 1-1000, owner only (0025). */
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

async function readingForm() {
  return within(await screen.findByRole("form", { name: "Website reading" }));
}

describe("Website reading", () => {
  it("lets the owner save depth and pages, and sends only those", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: noHistory,
      [PATCH]: () => json({ ...NOW, version: 4, crawl: { max_depth: 3, max_pages: 50 } }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await readingForm();

    const depth = form.getByLabelText(/Depth/);
    const pages = form.getByLabelText(/Pages and files/);
    expect(depth).toHaveValue(10);
    expect(pages).toHaveValue(200);
    const save = form.getByRole("button", { name: "Save website reading" });
    expect(save).toBeDisabled(); // nothing changed yet

    await user.clear(depth);
    await user.type(depth, "3");
    await user.clear(pages);
    await user.type(pages, "50");
    await user.click(save);

    await waitFor(() => expect(backend.calls(PATCH)).toHaveLength(1));
    expect(await backend.calls(PATCH)[0].json()).toEqual({
      expected_version: 3,
      crawl: { max_depth: 3, max_pages: 50 },
    });
    expect(await screen.findByText("Saved (version 4).")).toBeInTheDocument();
  });

  it.each([
    ["Depth", "1", "Enter a whole number from 2 to 10."],
    ["Depth", "11", "Enter a whole number from 2 to 10."],
    ["Depth", "2.5", "Enter a whole number from 2 to 10."],
    ["Pages and files", "0", "Enter a whole number from 1 to 1000."],
    ["Pages and files", "1001", "Enter a whole number from 1 to 1000."],
  ])("refuses %s %s", async (field, value, message) => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: noHistory,
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await readingForm();

    const input = form.getByLabelText(new RegExp(field));
    await user.clear(input);
    await user.type(input, value);

    expect(form.getByText(message)).toBeInTheDocument();
    expect(form.getByRole("button", { name: "Save website reading" })).toBeDisabled();
    expect(backend.calls(PATCH)).toHaveLength(0);
  });

  it.each(["admin", "knowledge_editor"] as const)("shows a %s the values only", async (role) => {
    mockFetch({ ...sessionAs(role), [CURRENT]: () => json(NOW), [HISTORY]: noHistory });
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await readingForm();

    await waitFor(() =>
      expect(form.getByText("Only the owner can change these.")).toBeInTheDocument(),
    );
    expect(form.getByLabelText(/Depth/)).toBeDisabled();
    expect(form.getByLabelText(/Pages and files/)).toBeDisabled();
    expect(form.queryByRole("button", { name: "Save website reading" })).toBeNull();
  });

  it("discards unsaved limits", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: noHistory,
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgeSettingsPage />);
    const form = await readingForm();
    const depth = form.getByLabelText(/Depth/);

    await user.clear(depth);
    await user.type(depth, "3");
    await user.click(form.getByRole("button", { name: "Discard changes" }));

    expect(depth).toHaveValue(10);
    expect(form.getByRole("button", { name: "Save website reading" })).toBeDisabled();
    expect(backend.calls(PATCH)).toHaveLength(0);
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
    const form = await readingForm();

    const depth = form.getByLabelText(/Depth/);
    await user.clear(depth);
    await user.type(depth, "4");
    await user.click(form.getByRole("button", { name: "Save website reading" }));

    expect(await form.findByRole("button", { name: "Load the latest version" })).toBeVisible();
  });

  it("is a Knowledge tab now, not part of Branding (decision 0011)", async () => {
    mockFetch({ ...sessionAs("owner"), [CURRENT]: () => json(NOW), [HISTORY]: noHistory });
    renderWithProviders(<KnowledgeSettingsPage />);
    await readingForm();

    const tabs = within(screen.getByRole("navigation", { name: "Knowledge" }));
    expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Sources",
      "Settings",
    ]);
    expect(tabs.getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/knowledge/settings",
    );
    expect(screen.getByRole("form", { name: "Sources in the chat" })).toBeInTheDocument();
  });

  it("is not for handoff specialists", async () => {
    mockFetch({ ...sessionAs("agent"), [CURRENT]: () => json(NOW) });
    renderWithProviders(<KnowledgeSettingsPage />);

    expect(
      await screen.findByText("Knowledge settings are managed by the owner."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Website reading" })).toBeNull();
  });
});
