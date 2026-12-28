import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { mockFetch } from "@/test/fetch-mock";
import { navigation } from "@/test/next-navigation";
import { renderWithProviders, sessionAs } from "@/test/render";

import { AppShell } from "./AppShell";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

/** The links of the menu on the left (the panel on phones is a second, separate menu). */
async function menuLinks() {
  await screen.findAllByRole("button", { name: "Log out" });
  return within(screen.getAllByRole("navigation", { name: "Main" })[0])
    .getAllByRole("link")
    .map((link) => link.textContent);
}

afterEach(() => {
  navigation.pathname = "/";
  document.documentElement.classList.remove("nexora-dark");
  window.localStorage.clear();
});

describe("AppShell", () => {
  it.each([
    [
      "owner",
      [
        "Home",
        "Knowledge",
        "Forms",
        "Branding",
        "Install",
        "Conversations",
        "Learned answers",
        "Analytics",
        "Team",
      ],
    ],
    // no Branding for knowledge editors (2026-12-24)
    ["knowledge_editor", ["Home", "Knowledge", "Forms", "Learned answers"]],
    ["viewer", ["Home", "Knowledge", "Forms", "Branding", "Analytics"]],
    ["agent", ["Home", "Forms", "Branding", "Conversations"]],
  ] as const)("shows a %s only the pages they can use", async (role, links) => {
    mockFetch(sessionAs(role));
    renderWithProviders(<AppShell>page</AppShell>);

    expect(await menuLinks()).toEqual(links);
  });

  it("hides Forms and Learned answers when they are switched off (decision 0031)", async () => {
    mockFetch(sessionAs("owner", ["forms", "learned_answers", "human_handoff"]));
    renderWithProviders(<AppShell>page</AppShell>);

    expect(await menuLinks()).toEqual([
      "Home",
      "Knowledge",
      "Branding",
      "Install",
      "Conversations",
      "Analytics",
      "Team",
    ]);
  });

  it("groups the menu as in the mockup and leaves out empty groups (decision 0010)", async () => {
    mockFetch(sessionAs("knowledge_editor", ["forms"]));
    renderWithProviders(<AppShell>page</AppShell>);

    await menuLinks();
    const menu = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(within(menu).getByText("Overview")).toBeInTheDocument();
    expect(within(menu).getByText("Set up")).toBeInTheDocument();
    expect(within(menu).getByText("Operate")).toBeInTheDocument(); // Learned answers
    expect(within(menu).queryByText("Manage")).not.toBeInTheDocument(); // nothing to manage
  });

  it("marks the page you are on, and not its parent", async () => {
    navigation.pathname = "/knowledge/candidates";
    mockFetch(sessionAs("owner"));
    renderWithProviders(<AppShell>page</AppShell>);
    await menuLinks();
    const menu = screen.getAllByRole("navigation", { name: "Main" })[0];

    expect(within(menu).getByRole("link", { name: "Learned answers" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(menu).getByRole("link", { name: "Knowledge" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(within(menu).getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("links your name to your profile (every role)", async () => {
    mockFetch(sessionAs("agent"));
    renderWithProviders(<AppShell>page</AppShell>);

    expect((await screen.findAllByRole("link", { name: "Profile: Asha" }))[0]).toHaveAttribute(
      "href",
      "/settings/profile",
    );
  });

  it("opens the menu on small screens with ☰ and closes it with Escape", async () => {
    mockFetch(sessionAs("owner"));
    const user = userEvent.setup();
    renderWithProviders(<AppShell>page</AppShell>);
    const open = await screen.findByRole("button", { name: "Open menu" });
    expect(open).toHaveAttribute("aria-expanded", "false");

    await user.click(open);

    const panel = screen.getByRole("dialog", { name: "Menu" });
    expect(open).toHaveAttribute("aria-expanded", "true");
    expect(within(panel).getByRole("link", { name: "Knowledge" })).toBeInTheDocument();
    expect(within(panel).getByRole("button", { name: "Log out" })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
    expect(open).toHaveFocus();
  });

  it("closes the phone menu when a page is chosen", async () => {
    mockFetch(sessionAs("owner"));
    const user = userEvent.setup();
    renderWithProviders(<AppShell>page</AppShell>);
    await user.click(await screen.findByRole("button", { name: "Open menu" }));

    const panel = screen.getByRole("dialog", { name: "Menu" });
    await user.click(within(panel).getByRole("link", { name: "Team" }));

    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
  });

  it("switches between light and dark, and remembers the choice", async () => {
    mockFetch(sessionAs("owner"));
    const user = userEvent.setup();
    renderWithProviders(<AppShell>page</AppShell>);
    const themes = (await screen.findAllByRole("radiogroup", { name: "Colour theme" }))[0];
    expect(within(themes).getByRole("radio", { name: /Device/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await user.click(within(themes).getByRole("radio", { name: /Dark/ }));
    expect(document.documentElement).toHaveClass("nexora-dark");
    expect(window.localStorage.getItem("nexora-theme")).toBe("dark");

    await user.click(within(themes).getByRole("radio", { name: /Light/ }));
    await waitFor(() => expect(document.documentElement).not.toHaveClass("nexora-dark"));
    expect(window.localStorage.getItem("nexora-theme")).toBe("light");

    await user.click(within(themes).getByRole("radio", { name: /Device/ }));
    expect(window.localStorage.getItem("nexora-theme")).toBeNull();
  });
});
