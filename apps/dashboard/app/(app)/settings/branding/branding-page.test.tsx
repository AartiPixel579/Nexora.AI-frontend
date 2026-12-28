/** Settings > Branding: the history of saved versions and going back to one (backend B12). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, SETTINGS, renderWithProviders, sessionAs } from "@/test/render";

import BrandingSettingsPage from "./page";

const CURRENT = "GET /api/core/v1/tenant/settings";
const HISTORY = "GET /api/core/v1/tenant/settings/versions";
const ROLLBACK = "POST /api/core/v1/tenant/settings/versions/1/rollback";

const NOW = { ...SETTINGS, version: 3, chatbot_name: "Acme Bot" };
const VERSIONS = [
  {
    version: 3,
    created_at: "2026-12-22T09:00:00Z",
    created_by: { id: OWNER.id, name: "Aarti Goyal" },
    change_note: null,
    restored_from: null,
  },
  {
    version: 2,
    created_at: "2026-12-21T09:00:00Z",
    created_by: { id: OWNER.id, name: "Aarti Goyal" },
    change_note: "New colours",
    restored_from: null,
  },
  {
    version: 1,
    created_at: "2026-12-08T10:00:00Z",
    created_by: null,
    change_note: null,
    restored_from: null,
  },
];
const page = (items: unknown[]) => json({ page: 1, page_size: 20, total: items.length, items });

describe("Branding languages (hidden for now)", () => {
  it("shows no Languages section", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: () => page(VERSIONS),
    });
    renderWithProviders(<BrandingSettingsPage />);

    await screen.findByRole("listitem", { name: "Version 3" });
    expect(screen.queryByRole("group", { name: "Languages" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^English/)).not.toBeInTheDocument();
  });
});

describe("Branding history", () => {
  it("lists every version, newest first, with who saved it and which one is in use", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: () => page(VERSIONS),
    });
    renderWithProviders(<BrandingSettingsPage />);

    const three = await screen.findByRole("listitem", { name: "Version 3" });
    expect(within(three).getByText("Live")).toBeInTheDocument();
    expect(within(three).getByText(/by Aarti Goyal/)).toBeInTheDocument();
    expect(within(three).queryByRole("button", { name: "Make live" })).not.toBeInTheDocument();

    const two = screen.getByRole("listitem", { name: "Version 2" });
    expect(within(two).getByText("New colours")).toBeInTheDocument();
    expect(within(two).getByRole("button", { name: "Make live" })).toBeInTheDocument();
  });

  it("shows how an old version looked", async () => {
    mockFetch({
      ...sessionAs("admin"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: () => page(VERSIONS),
      "GET /api/core/v1/tenant/settings/versions/1": () =>
        json({ ...VERSIONS[2], settings: { ...SETTINGS, chatbot_name: "Old Helper" } }),
    });
    const user = userEvent.setup();
    renderWithProviders(<BrandingSettingsPage />);

    const one = await screen.findByRole("listitem", { name: "Version 1" });
    await user.click(within(one).getByRole("button", { name: "View" }));

    expect(await within(one).findAllByText("Old Helper")).not.toHaveLength(0);
    expect(within(one).getByRole("figure", { name: "Widget preview" })).toBeInTheDocument();
  });

  it("makes an old version live again after confirming (no new version)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: [() => page(VERSIONS), () => page(VERSIONS)],
      [ROLLBACK]: () => json({ ...SETTINGS, version: 1 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<BrandingSettingsPage />);

    const one = await screen.findByRole("listitem", { name: "Version 1" });
    await user.click(within(one).getByRole("button", { name: "Make live" }));
    const dialog = screen.getByRole("dialog", { name: "Make version 1 live?" });
    expect(dialog).toHaveTextContent("Nothing is deleted");
    await user.click(within(dialog).getByRole("button", { name: "Make live" }));

    expect(await screen.findByText("Version 1 is live again.")).toBeInTheDocument();
    expect(backend.calls(ROLLBACK)).toHaveLength(1);
    // no new version: version 1 itself is marked live now
    const liveOne = await screen.findByRole("listitem", { name: "Version 1" });
    await waitFor(() => expect(within(liveOne).getByText("Live")).toBeInTheDocument());
    expect(screen.queryByRole("listitem", { name: "Version 4" })).toBeNull();
  });

  it("shows the backend's message when going back fails", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: () => page(VERSIONS),
      [ROLLBACK]: () => apiError(403, "permission_denied"),
    });
    const user = userEvent.setup();
    renderWithProviders(<BrandingSettingsPage />);

    const one = await screen.findByRole("listitem", { name: "Version 1" });
    await user.click(within(one).getByRole("button", { name: "Make live" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Make live" }));

    expect(await screen.findByText("Your role is not allowed to do this.")).toBeInTheDocument();
  });

  it("a knowledge editor does not see Branding at all", async () => {
    const backend = mockFetch({ ...sessionAs("knowledge_editor"), [CURRENT]: () => json(NOW) });
    renderWithProviders(<BrandingSettingsPage />);

    expect(
      await screen.findByText("Branding is managed by the owner and admins."),
    ).toBeInTheDocument();
    expect(backend.calls(CURRENT)).toHaveLength(0);
    expect(backend.calls(HISTORY)).toHaveLength(0);
  });

  it("a handoff specialist does not see the history", async () => {
    const backend = mockFetch({ ...sessionAs("agent"), [CURRENT]: () => json(NOW) });
    renderWithProviders(<BrandingSettingsPage />);

    expect(await screen.findByRole("heading", { name: "Branding" })).toBeInTheDocument();
    expect(screen.queryByText("History")).not.toBeInTheDocument();
    expect(backend.calls(HISTORY)).toHaveLength(0);
  });

  it("has no knowledge settings any more: they are in Knowledge > Settings (0011)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: () => page(VERSIONS),
    });
    renderWithProviders(<BrandingSettingsPage />);

    expect(await screen.findByRole("group", { name: /^Greeting/ })).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Website reading" })).toBeNull();
    expect(screen.queryByRole("form", { name: "Sources in the chat" })).toBeNull();
  });

  it("an old viewer account sees no Branding (decision 0011)", async () => {
    mockFetch({ ...sessionAs("viewer"), [CURRENT]: () => json(NOW) });
    renderWithProviders(<BrandingSettingsPage />);

    expect(
      await screen.findByText("Branding is managed by the owner and admins."),
    ).toBeInTheDocument();
  });
});
