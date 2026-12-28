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
  it("creates a publishable key with its domains and shows the full key only once", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([]), () => page([KEY])],
      "POST /api/core/v1/api-keys": () =>
        json({ api_key: KEY, key: "pk_FULLSECRETVALUE0000000000000000000a1b2" }, 201),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "Create key" }));
    await user.type(screen.getByLabelText("Name"), "Shop widget");
    await user.type(screen.getByLabelText("Allowed website domains"), "https://Shop.Example.com/x");
    await user.click(screen.getByRole("button", { name: "Add domain" }));
    await user.click(screen.getByRole("button", { name: "Create key" }));

    expect(await screen.findByLabelText("Full API key")).toHaveTextContent(
      "pk_FULLSECRETVALUE0000000000000000000a1b2",
    );
    expect(await backend.calls("POST /api/core/v1/api-keys")[0].json()).toEqual({
      type: "publishable",
      name: "Shop widget",
      allowed_domains: ["shop.example.com"],
    });

    await user.click(screen.getByRole("button", { name: "I have saved it" }));
    expect(screen.queryByLabelText("Full API key")).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("FULLSECRETVALUE");
    expect(await screen.findByText("pk_…a1b2")).toBeInTheDocument();
  });

  it("shows the chat link and website code with a new publishable key", async () => {
    const full = "pk_" + "c".repeat(40);
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/api-keys": () =>
        json({ api_key: { ...KEY, allowed_domains: ["shop.example.com"] }, key: full }, 201),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "Create key" }));
    await user.type(screen.getByLabelText("Name"), "Shop widget");
    await user.type(screen.getByLabelText("Allowed website domains"), "shop.example.com");
    await user.click(screen.getByRole("button", { name: "Add domain" }));
    await user.click(screen.getByRole("button", { name: "Create key" }));

    expect(await screen.findByLabelText("Button link")).toHaveTextContent(
      `http://localhost:3001/c/${full}`,
    );
    expect(screen.getByLabelText("Chat bubble code")).toHaveTextContent(
      `<script src="http://localhost:3001/widget.js" data-key="${full}" async></script>`,
    );
    expect(screen.getByRole("link", { name: "Try the chat page" })).toHaveAttribute(
      "href",
      `http://localhost:3001/c/${full}`,
    );
    // plain-words steps: paste into <head>, publish; no example domain of ours
    expect(screen.getByText(/part\s+of your website/)).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("www.yourcompany.com");
    // companies list only their own websites: never "also add our host"
    expect(screen.getByRole("note")).not.toHaveTextContent("also add");
    await user.click(screen.getByRole("button", { name: "Copy Chat bubble code" }));
    expect(await navigator.clipboard.readText()).toContain(`data-key="${full}"`);
  });

  it("has no install box for secret keys", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/api-keys": [
        () =>
          json(
            { api_key: { ...KEY, allowed_domains: ["localhost"] }, key: "pk_" + "d".repeat(40) },
            201,
          ),
        () =>
          json(
            {
              api_key: { ...KEY, type: "secret", prefix: "sk_", allowed_domains: [] },
              key: "sk_" + "e".repeat(40),
            },
            201,
          ),
      ],
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "Create key" }));
    await user.type(screen.getByLabelText("Name"), "Widget");
    await user.type(screen.getByLabelText("Allowed website domains"), "localhost");
    await user.click(screen.getByRole("button", { name: "Add domain" }));
    await user.click(screen.getByRole("button", { name: "Create key" }));
    expect(await screen.findByLabelText("Button link")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "I have saved it" }));

    await user.click(screen.getByRole("button", { name: "Create key" }));
    await user.click(screen.getByLabelText(/Secret key \(sk_\)/));
    await user.type(screen.getByLabelText("Name"), "Server");
    await user.click(screen.getByRole("button", { name: "Create key" }));
    expect(await screen.findByLabelText("Full API key")).toHaveTextContent("sk_");
    expect(screen.queryByLabelText("Button link")).not.toBeInTheDocument();
    expect(backend.calls("POST /api/core/v1/api-keys")).toHaveLength(2);
  });

  it("copies the key to the clipboard", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/api-keys": () => json({ api_key: KEY, key: "pk_COPYME" }, 201),
    });
    const user = userEvent.setup(); // provides a test clipboard
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "Create key" }));
    await user.type(screen.getByLabelText("Name"), "Shop widget");
    await user.click(screen.getByRole("button", { name: "Create key" }));
    await user.click(await screen.findByRole("button", { name: "Copy" }));

    expect(await navigator.clipboard.readText()).toBe("pk_COPYME");
    expect(screen.getByRole("button", { name: "Copied ✓" })).toBeInTheDocument();
  });

  it("asks for domains only for publishable keys", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/api-keys": () =>
        json({ api_key: { ...KEY, type: "secret", allowed_domains: [] }, key: "sk_X" }, 201),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "Create key" }));
    expect(screen.getByText(/the widget will not work anywhere/i)).toBeInTheDocument();
    await user.click(screen.getByLabelText(/Secret key \(sk_\)/));
    expect(screen.queryByLabelText("Allowed website domains")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), "CRM");
    await user.click(screen.getByRole("button", { name: "Create key" }));

    await screen.findByLabelText("Full API key");
    expect(await backend.calls("POST /api/core/v1/api-keys")[0].json()).toEqual({
      type: "secret",
      name: "CRM",
    });
  });

  it("refuses a domain that is not a host before sending anything", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await user.click(await screen.findByRole("button", { name: "Create key" }));
    await user.type(screen.getByLabelText("Allowed website domains"), "*.acme.com");
    await user.click(screen.getByRole("button", { name: "Add domain" }));

    expect(screen.getByText(/Enter a website domain like www.acme.com/)).toBeInTheDocument();
  });

  it("rotates after confirming and shows the new key once", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([KEY]),
      "POST /api/core/v1/api-keys/k1/rotate": () =>
        json({ api_key: { ...KEY, id: "k2" }, key: "pk_NEWKEY" }, 201),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("listitem", { name: "Shop widget" });
    await user.click(within(row).getByRole("button", { name: "Rotate" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/stops working immediately/);
    await user.click(within(dialog).getByRole("button", { name: "Rotate key" }));

    expect(await screen.findByLabelText("Full API key")).toHaveTextContent("pk_NEWKEY");
    expect(backend.calls("POST /api/core/v1/api-keys/k1/rotate")).toHaveLength(1);
  });

  it("does nothing when the confirmation is cancelled", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([KEY]) });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("listitem", { name: "Shop widget" });
    await user.click(within(row).getByRole("button", { name: "Revoke" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(backend.keys()).not.toContain("POST /api/core/v1/api-keys/k1/revoke");
  });

  it("explains a key that was already revoked elsewhere (409) and reloads the list", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([KEY]),
      "POST /api/core/v1/api-keys/k1/revoke": () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("listitem", { name: "Shop widget" });
    await user.click(within(row).getByRole("button", { name: "Revoke" }));
    await user.click(screen.getByRole("button", { name: "Revoke key" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/already revoked or rotated/);
    await waitFor(() => expect(backend.calls(LIST).length).toBeGreaterThanOrEqual(2));
  });

  it("renames a key and changes its domains", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([KEY]),
      "PATCH /api/core/v1/api-keys/k1": () => json({ ...KEY, name: "Main shop" }),
    });
    const user = userEvent.setup();
    await openDeveloperKeys();

    const row = await screen.findByRole("listitem", { name: "Shop widget" });
    await user.click(within(row).getByRole("button", { name: "Edit" }));
    await user.clear(within(row).getByLabelText("Name"));
    await user.type(within(row).getByLabelText("Name"), "Main shop");
    await user.click(within(row).getByRole("button", { name: "Remove shop.example.com" }));
    await user.click(within(row).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(backend.calls("PATCH /api/core/v1/api-keys/k1")).toHaveLength(1));
    expect(await backend.calls("PATCH /api/core/v1/api-keys/k1")[0].json()).toEqual({
      name: "Main shop",
      allowed_domains: [],
    });
  });

  it("lists revoked keys only when asked", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([KEY]) });
    const user = userEvent.setup();
    await openDeveloperKeys();

    await screen.findByRole("listitem", { name: "Shop widget" });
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
        /Working: the chat was last used .+ on shop\.example\.com/,
      );
      // The full key is never shown again by itself
      expect(screen.queryByLabelText("Website code")).not.toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Get the code" }));
      const dialog = within(screen.getByRole("dialog", { name: "Get a new website code?" }));
      await user.click(dialog.getByRole("button", { name: "Get the code" }));

      await waitFor(() =>
        expect(backend.calls("POST /api/core/v1/api-keys/k1/rotate")).toHaveLength(1),
      );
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

      expect(await screen.findByText("Add your website in step 1 to get the code.")).toBeVisible();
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
  });
});
