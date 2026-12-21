import { screen } from "@testing-library/react";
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
    const shown = screen.getAllByRole("link").map((link) => link.textContent);
    expect(shown).toEqual(links);
  });
});
