/** Specialists check in while the dashboard is open; there is no Away switch (0040). */
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

import { AppShell } from "@/components/AppShell";
import { mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

const BEAT = "POST /api/core/v1/auth/me/heartbeat";

describe("check-in without a switch", () => {
  it.each(["owner", "agent", "admin"] as const)(
    "a %s who answers handed-over chats checks in, and sees no Available/Away switch",
    async (role) => {
      const backend = mockFetch({
        ...sessionAs(role),
        [BEAT]: () => new Response(null, { status: 204 }),
      });
      renderWithProviders(<AppShell>page</AppShell>);

      await screen.findByRole("navigation", { name: "Main" });
      await vi.waitFor(() => expect(backend.calls(BEAT).length).toBeGreaterThan(0));
      expect(screen.queryByRole("switch", { name: /Available/ })).not.toBeInTheDocument();
    },
  );

  it("a knowledge editor does not check in", async () => {
    const backend = mockFetch(sessionAs("knowledge_editor"));
    renderWithProviders(<AppShell>page</AppShell>);

    await screen.findByRole("navigation", { name: "Main" });
    expect(backend.keys()).not.toContain(BEAT);
  });
});
