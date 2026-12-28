/** The "Available" switch and the dashboard's check-ins (decision 0035). */
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import { AvailableSwitch } from "./AvailableSwitch";

const BEAT = "POST /api/core/v1/auth/me/heartbeat";
const SWITCH = "PUT /api/core/v1/auth/me/availability";

afterEach(() => vi.useRealTimers());

describe("Available switch", () => {
  it("switches on and off for a Handoff specialist", async () => {
    const backend = mockFetch({
      ...sessionAs("agent"),
      [BEAT]: () => new Response(null, { status: 204 }),
      [SWITCH]: [
        () => json({ ...OWNER, role: "agent", available: true }),
        () => json({ ...OWNER, role: "agent", available: false }),
      ],
    });
    const user = userEvent.setup();
    renderWithProviders(<AvailableSwitch />);

    const toggle = await screen.findByRole("switch", { name: "Available for handed-over chats" });
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveTextContent("Away");

    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
    expect(toggle).toHaveTextContent("Available");
    expect(await backend.calls(SWITCH)[0].json()).toEqual({ available: true });

    await user.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"));
  });

  it("checks in at once and every 30 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const backend = mockFetch({
      ...sessionAs("agent"),
      [BEAT]: () => new Response(null, { status: 204 }),
    });
    renderWithProviders(<AvailableSwitch />);

    await screen.findByRole("switch");
    await waitFor(() => expect(backend.calls(BEAT)).toHaveLength(1));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    await waitFor(() => expect(backend.calls(BEAT)).toHaveLength(2));
  });

  // Owners: not shown (Aarti, 2026-12-28: "unnecessary for now")
  it.each(["owner", "admin", "knowledge_editor"] as const)("is not shown to a %s", async (role) => {
    const backend = mockFetch(sessionAs(role));
    renderWithProviders(<AvailableSwitch />);

    await waitFor(() => expect(backend.calls("GET /api/core/v1/auth/me")).toHaveLength(1));
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(backend.calls(BEAT)).toHaveLength(0);
  });

  it("is not shown while handing over is hidden (decision 0031)", async () => {
    const backend = mockFetch(sessionAs("agent", ["human_handoff"]));
    renderWithProviders(<AvailableSwitch />);

    await waitFor(() => expect(backend.calls("GET /api/core/v1/auth/me")).toHaveLength(1));
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(backend.calls(BEAT)).toHaveLength(0);
  });
});
