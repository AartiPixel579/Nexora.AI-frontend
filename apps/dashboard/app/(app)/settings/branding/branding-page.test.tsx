/** Settings > Branding: the history of saved versions and going back to one (backend B12). */
import { screen, within } from "@testing-library/react";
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

describe("Branding history", () => {
  it("lists every version, newest first, with who saved it and which one is in use", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: () => page(VERSIONS),
    });
    renderWithProviders(<BrandingSettingsPage />);

    const three = await screen.findByRole("listitem", { name: "Version 3" });
    expect(within(three).getByText("In use")).toBeInTheDocument();
    expect(within(three).getByText(/by Aarti Goyal/)).toBeInTheDocument();
    expect(
      within(three).queryByRole("button", { name: "Use this version" }),
    ).not.toBeInTheDocument();

    const two = screen.getByRole("listitem", { name: "Version 2" });
    expect(within(two).getByText("New colours")).toBeInTheDocument();
    expect(within(two).getByRole("button", { name: "Use this version" })).toBeInTheDocument();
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

  it("uses an old version again after confirming (saved as a new version)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [CURRENT]: () => json(NOW),
      [HISTORY]: [
        () => page(VERSIONS),
        () =>
          page([
            {
              version: 4,
              created_at: "2026-12-22T10:00:00Z",
              created_by: { id: OWNER.id, name: "Aarti Goyal" },
              change_note: "Back to version 1",
              restored_from: 1,
            },
            ...VERSIONS,
          ]),
      ],
      [ROLLBACK]: () => json({ ...SETTINGS, version: 4 }, 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<BrandingSettingsPage />);

    const one = await screen.findByRole("listitem", { name: "Version 1" });
    await user.click(within(one).getByRole("button", { name: "Use this version" }));
    const dialog = screen.getByRole("dialog", { name: "Use version 1 again?" });
    await user.click(within(dialog).getByRole("button", { name: "Use this version" }));

    expect(
      await screen.findByText("Version 1 is in use again (saved as version 4)."),
    ).toBeInTheDocument();
    expect(await backend.calls(ROLLBACK)[0].json()).toEqual({ change_note: "Back to version 1" });
    const four = await screen.findByRole("listitem", { name: "Version 4" });
    expect(within(four).getByText("In use")).toBeInTheDocument();
    expect(within(four).getByText(/back to version 1/)).toBeInTheDocument();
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
    await user.click(within(one).getByRole("button", { name: "Use this version" }));
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Use this version" }),
    );

    expect(await screen.findByText("Your role is not allowed to do this.")).toBeInTheDocument();
  });

  it.each(["knowledge_editor", "agent", "viewer"] as const)(
    "a %s does not see the history",
    async (role) => {
      const backend = mockFetch({ ...sessionAs(role), [CURRENT]: () => json(NOW) });
      renderWithProviders(<BrandingSettingsPage />);

      expect(await screen.findByText("Branding")).toBeInTheDocument();
      expect(screen.queryByText("History")).not.toBeInTheDocument();
      expect(backend.calls(HISTORY)).toHaveLength(0);
    },
  );
});
