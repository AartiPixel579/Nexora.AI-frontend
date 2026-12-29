/** Settings > API keys (F03): create, show once, copy, rotate, revoke, roles. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import ApiKeysPage from "./page";

const LIST = "GET /api/core/v1/api-keys";
const KEY = {
  id: "k1",
  type: "publishable",
  name: "Shop widget",
  prefix: "pk_",
  last4: "a1b2",
  allowed_domains: ["shop.example.com"],
  created_at: "2026-12-08T10:00:00Z",
  created_by: { id: OWNER.id, name: OWNER.name },
  last_used_at: null,
  revoked_at: null,
  replaced_by: null,
};
const page = (items: unknown[]) => json({ page: 1, page_size: 20, total: items.length, items });

/** Install opens on "Add to your website"; these tests are about the Developer keys tab. */
async function openDeveloperKeys() {
  renderWithProviders(<ApiKeysPage />);
  await userEvent.setup().click(await screen.findByRole("button", { name: "Developer keys" }));
}

describe("API keys page", () => {
  const SECRET = {
    ...KEY,
    id: "s1",
    type: "secret",
    name: "CRM sync",
    prefix: "sk_",
    allowed_domains: [],
  };

  it("creates a secret key with a name only and shows the full key once", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([]), () => page([SECRET])],
      "POST /api/core/v1/api-keys": () =>
        json({ api_key: SECRET, key: "sk_FULLSECRETVALUE0000000000000000000a1b2" }, 201),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "New secret key" }));
    // website keys are made in "Add to your website": no type choice, no domains here
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Allowed website domains")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), "CRM sync");
    await user.click(screen.getByRole("button", { name: "Create secret key" }));

    expect(await screen.findByLabelText("Full API key")).toHaveTextContent(
      "sk_FULLSECRETVALUE0000000000000000000a1b2",
    );
    expect(await backend.calls("POST /api/core/v1/api-keys")[0].json()).toEqual({
      type: "secret",
      name: "CRM sync",
    });

    await user.click(screen.getByRole("button", { name: "I have saved it" }));
    expect(screen.queryByLabelText("Full API key")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("FULLSECRETVALUE");
    const row = await screen.findByRole("row", { name: "CRM sync" });
    expect(within(row).getByText("sk_…a1b2")).toBeInTheDocument();
    expect(within(row).getByText("Secret")).toBeInTheDocument();
  });

  it("lists keys as a table: name, type, key, created · last used", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([{ ...KEY, last_used_at: "2026-12-23T09:56:00Z" }, SECRET]),
    });
    await openDeveloperKeys();

    const website = await screen.findByRole("row", { name: "Shop widget" });
    expect(within(website).getByText("Website")).toBeInTheDocument();
    expect(within(website).getByText("shop.example.com")).toBeInTheDocument();
    expect(within(website).getByText(/Last used/)).toBeInTheDocument();
    expect(
      within(screen.getByRole("row", { name: "CRM sync" })).getByText("Never used"),
    ).toBeVisible();
    // no red Revoke button on every row: Rotate and Revoke sit in each row's ⋯ menu
    const menu = within(website).getByRole("group", { name: "Actions for Shop widget" });
    expect(within(menu).getByRole("button", { name: "Revoke" })).toBeInTheDocument();
    expect(within(website).getByLabelText("More actions for Shop widget")).toBeInTheDocument();
  });

  it("copies the key to the clipboard", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/api-keys": () => json({ api_key: SECRET, key: "sk_COPYME" }, 201),
    });
    const user = userEvent.setup(); // provides a test clipboard
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "New secret key" }));
    await user.type(screen.getByLabelText("Name"), "CRM sync");
    await user.click(screen.getByRole("button", { name: "Create secret key" }));
    await user.click(await screen.findByRole("button", { name: "Copy" }));

    expect(await navigator.clipboard.readText()).toBe("sk_COPYME");
    expect(screen.getByRole("button", { name: "Copied ✓" })).toBeInTheDocument();
  });

  it("rotates from the ⋯ menu after confirming and shows the new key once", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([SECRET]),
      "POST /api/core/v1/api-keys/s1/rotate": () =>
        json({ api_key: { ...SECRET, id: "s2" }, key: "sk_NEWKEY" }, 201),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("row", { name: "CRM sync" });
    await user.click(within(row).getByLabelText("More actions for CRM sync"));
    await user.click(within(row).getByRole("button", { name: "Rotate" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/stops working immediately/);
    await user.click(within(dialog).getByRole("button", { name: "Rotate key" }));

    expect(await screen.findByLabelText("Full API key")).toHaveTextContent("sk_NEWKEY");
    expect(backend.calls("POST /api/core/v1/api-keys/s1/rotate")).toHaveLength(1);
  });

  it("does nothing when the confirmation is cancelled", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([SECRET]) });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("row", { name: "CRM sync" });
    await user.click(within(row).getByLabelText("More actions for CRM sync"));
    await user.click(within(row).getByRole("button", { name: "Revoke" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(backend.keys()).not.toContain("POST /api/core/v1/api-keys/s1/revoke");
  });

  it("explains a key that was already revoked elsewhere (409) and reloads the list", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([SECRET]),
      "POST /api/core/v1/api-keys/s1/revoke": () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("row", { name: "CRM sync" });
    await user.click(within(row).getByLabelText("More actions for CRM sync"));
    await user.click(within(row).getByRole("button", { name: "Revoke" }));
    await user.click(screen.getByRole("button", { name: "Revoke key" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/already revoked or rotated/);
    await waitFor(() => expect(backend.calls(LIST).length).toBeGreaterThanOrEqual(2));
  });

  it("renames a key from the ⋯ menu", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([SECRET]),
      "PATCH /api/core/v1/api-keys/s1": () => json({ ...SECRET, name: "CRM" }),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("row", { name: "CRM sync" });
    await user.click(within(row).getByLabelText("More actions for CRM sync"));
    await user.click(within(row).getByRole("button", { name: "Edit" }));
    await user.clear(within(row).getByLabelText("Name"));
    await user.type(within(row).getByLabelText("Name"), "CRM");
    await user.click(within(row).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(backend.calls("PATCH /api/core/v1/api-keys/s1")).toHaveLength(1));
    expect(await backend.calls("PATCH /api/core/v1/api-keys/s1")[0].json()).toEqual({
      name: "CRM",
    });
  });

  it("lists revoked keys only when asked", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([SECRET]) });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await screen.findByRole("row", { name: "CRM sync" });
    expect(new URL(backend.calls(LIST)[0].url).searchParams.get("include_revoked")).toBe("false");
    await user.click(screen.getByLabelText("Show revoked and rotated keys"));

    await waitFor(() =>
      expect(new URL(backend.calls(LIST).at(-1)!.url).searchParams.get("include_revoked")).toBe(
        "true",
      ),
    );
  });

  it.each(["knowledge_editor", "viewer", "agent"] as const)(
    "is not available to the %s role",
    async (role) => {
      const backend = mockFetch(sessionAs(role));
      renderWithProviders(<ApiKeysPage />);

      expect(
        await screen.findByText("Only an owner or admin can manage API keys."),
      ).toBeInTheDocument();
      expect(backend.keys()).not.toContain(LIST);
    },
  );

  describe("Add to your website (redesign mockup)", () => {
    const WEBSITE = { ...KEY, last_used_at: "2026-12-23T09:56:00Z" };

    it("shows the websites, the code only after Get the code, and that it works", async () => {
      const full = "pk_" + "d".repeat(40);
      const backend = mockFetch({
        ...sessionAs("owner"),
        [LIST]: () => page([WEBSITE]),
        "POST /api/core/v1/api-keys/k1/rotate": () =>
          json({ api_key: { ...WEBSITE, id: "k2" }, key: full }),
      });
      const user = userEvent.setup();
      renderWithProviders(<ApiKeysPage />);

      const step1 = await screen.findByRole("region", { name: /Step 1: Where will/ });
      expect(within(step1).getByText("shop.example.com")).toBeInTheDocument();
      expect(screen.getByRole("region", { name: /Step 3/ })).toHaveTextContent(
        /✓ Found on shop\.example\.com · last seen/,
      );
      // The full key is never shown again by itself: an example until Get the code
      expect(screen.queryByLabelText("Website code")).not.toBeInTheDocument();
      expect(screen.getByLabelText("Example code")).toHaveTextContent('data-key="pk_live_..."');

      await user.click(screen.getByRole("button", { name: "Get the code" }));
      const dialog = within(screen.getByRole("dialog", { name: "Get a new website code?" }));
      await user.click(dialog.getByRole("button", { name: "Get the code" }));

      await waitFor(() =>
        expect(backend.calls("POST /api/core/v1/api-keys/k1/rotate")).toHaveLength(1),
      );
    });

    it("rotates an unused domain-less website key on first domain so the live code appears immediately", async () => {
      const full = "pk_" + "f".repeat(40);
      let current = { ...KEY, allowed_domains: [] as string[], last_used_at: null };
      mockFetch({
        ...sessionAs("owner"),
        [LIST]: () => page([current]),
        "PATCH /api/core/v1/api-keys/k1": () => {
          current = { ...current, allowed_domains: ["www.acme.com"] };
          return json(current);
        },
        "POST /api/core/v1/api-keys/k1/rotate": () => {
          current = { ...current, id: "k2" };
          return json({ api_key: current, key: full });
        },
      });
      const user = userEvent.setup();
      renderWithProviders(<ApiKeysPage />);

      await user.type(await screen.findByLabelText("Website address"), "www.acme.com");
      await user.click(screen.getByRole("button", { name: "Add website" }));

      expect(await screen.findByLabelText("Website code")).toHaveTextContent(`data-key="${full}"`);
    });

    it("adds a website to the website key at once", async () => {
      const backend = mockFetch({
        ...sessionAs("owner"),
        [LIST]: () => page([WEBSITE]),
        "PATCH /api/core/v1/api-keys/k1": () =>
          json({ ...WEBSITE, allowed_domains: ["shop.example.com", "www.acme.com"] }),
      });
      const user = userEvent.setup();
      renderWithProviders(<ApiKeysPage />);

      await user.type(await screen.findByLabelText("Website address"), "https://www.Acme.com/x");
      await user.click(screen.getByRole("button", { name: "Add website" }));

      await waitFor(() => expect(backend.calls("PATCH /api/core/v1/api-keys/k1")).toHaveLength(1));
      expect(await backend.calls("PATCH /api/core/v1/api-keys/k1")[0].json()).toEqual({
        allowed_domains: ["shop.example.com", "www.acme.com"],
      });
    });

    it("the first website makes the website key and shows its code", async () => {
      const full = "pk_" + "e".repeat(40);
      const backend = mockFetch({
        ...sessionAs("owner"),
        [LIST]: [() => page([]), () => page([{ ...KEY, allowed_domains: ["www.acme.com"] }])],
        "POST /api/core/v1/api-keys": () =>
          json({ api_key: { ...KEY, allowed_domains: ["www.acme.com"] }, key: full }, 201),
      });
      const user = userEvent.setup();
      renderWithProviders(<ApiKeysPage />);

      // No website yet: an example only, Copy, Get the code and Check installation are off
      const step2 = await screen.findByRole("region", { name: /Step 2/ });
      expect(within(step2).getByLabelText("Example code")).toHaveTextContent(
        '<script src="http://localhost:3001/widget.js" data-key="pk_live_..." async></script>',
      );
      expect(within(step2).getByRole("button", { name: "Copy" })).toBeDisabled();
      expect(within(step2).getByText(/Add at least one website in Step 1 first/)).toBeVisible();
      expect(within(step2).queryByRole("button", { name: "Get the code" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Check installation" })).toBeDisabled();
      await user.type(screen.getByLabelText("Website address"), "www.acme.com");
      await user.click(screen.getByRole("button", { name: "Add website" }));

      expect(await screen.findByLabelText("Website code")).toHaveTextContent(
        `<script src="http://localhost:3001/widget.js" data-key="${full}" async></script>`,
      );
      expect(await backend.calls("POST /api/core/v1/api-keys")[0].json()).toEqual({
        type: "publishable",
        name: "Website",
        allowed_domains: ["www.acme.com"],
      });
    });

    it("a website key without websites gives no code until one is added", async () => {
      mockFetch({ ...sessionAs("owner"), [LIST]: () => page([{ ...KEY, allowed_domains: [] }]) });
      renderWithProviders(<ApiKeysPage />);

      const step2 = await screen.findByRole("region", { name: /Step 2/ });
      expect(within(step2).getByText(/Add at least one website in Step 1 first/)).toBeVisible();
      expect(within(step2).queryByRole("button", { name: "Get the code" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Check installation" })).toBeDisabled();
      expect(screen.getByRole("region", { name: /Step 3/ })).toHaveTextContent(
        "Checks whether the chat has been seen live on your website",
      );
    });

    it("says when the chat was not seen yet", async () => {
      mockFetch({ ...sessionAs("owner"), [LIST]: () => page([KEY]) });
      renderWithProviders(<ApiKeysPage />);

      const step3 = await screen.findByRole("region", { name: /Step 3/ });
      expect(step3).toHaveTextContent(
        "Not seen yet — paste the script on your website and open a page.",
      );
      expect(within(step3).getByRole("button", { name: "Check installation" })).toBeEnabled();
    });
  });
});
