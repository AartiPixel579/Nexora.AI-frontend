import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import { TopBar } from "./TopBar";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

describe("TopBar", () => {
  it.each([
    [
      "owner",
      [
        "Home",
        "Knowledge",
        "Learned answers",
        "Conversations",
        "Forms",
        "Analytics",
        "API keys",
        "Team",
        "Branding",
      ],
    ],
    ["knowledge_editor", ["Home", "Knowledge", "Learned answers", "Forms", "Branding"]],
    ["viewer", ["Home", "Knowledge", "Forms", "Analytics", "Branding"]],
    ["agent", ["Home", "Conversations", "Forms", "Branding"]],
  ] as const)("shows a %s only the pages they can use", async (role, links) => {
    mockFetch(sessionAs(role));
    renderWithProviders(<TopBar />);

    await screen.findByRole("button", { name: "Log out" });
    const shown = within(screen.getByRole("navigation"))
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(shown).toEqual(links);
  });

  it("hides Forms and Learned answers when they are switched off (decision 0031)", async () => {
    mockFetch(sessionAs("owner", ["forms", "learned_answers", "human_handoff"]));
    renderWithProviders(<TopBar />);

    await screen.findByRole("button", { name: "Log out" });
    const shown = within(screen.getByRole("navigation"))
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(shown).toEqual([
      "Home",
      "Knowledge",
      "Conversations",
      "Analytics",
      "API keys",
      "Team",
      "Branding",
    ]);
  });

  it("links your name to your profile (every role)", async () => {
    mockFetch(sessionAs("agent"));
    renderWithProviders(<TopBar />);

    expect(await screen.findByRole("link", { name: "Profile: Asha" })).toHaveAttribute(
      "href",
      "/settings/profile",
    );
  });
});
