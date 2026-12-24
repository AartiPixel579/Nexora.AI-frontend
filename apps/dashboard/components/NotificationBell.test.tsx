/** The notification bell (backend decision 0028). */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import { NotificationBell } from "./NotificationBell";
import { AppShell } from "./AppShell";

vi.mock("next/navigation", async () => (await import("@/test/next-navigation")).navigationMock);

const BELL = "GET /api/core/v1/notifications";
const READ = "POST /api/core/v1/notifications/read";

const WAITING = {
  id: "source-s1-v1",
  kind: "source_waiting",
  text: '"Price list" (version 1) is waiting for approval.',
  link: "/knowledge?status=pending",
  at: "2026-12-23T04:00:00Z",
  unread: true,
};
const NEWS = {
  id: "approved-v1",
  kind: "version_approved",
  text: 'Your "FAQ" (version 2) was approved by Asha (Owner).',
  link: "/knowledge",
  at: "2026-12-23T03:00:00Z",
  unread: true,
};

describe("NotificationBell", () => {
  it("shows the number and opens the list with links to the pages", async () => {
    mockFetch({ ...sessionAs("owner"), [BELL]: () => json({ count: 2, items: [WAITING, NEWS] }) });
    const user = userEvent.setup();
    renderWithProviders(<NotificationBell />);

    const button = await screen.findByRole("button", { name: "Notifications (2 new)" });
    expect(within(button).getByText("2")).toBeInTheDocument();
    await user.click(button);

    const panel = screen.getByRole("region", { name: "Notifications" });
    const waiting = within(panel).getByRole("link", { name: /is waiting for approval/ });
    expect(waiting).toHaveAttribute("href", "/knowledge?status=pending");
    expect(waiting).toHaveTextContent("To do ·");
    expect(within(panel).getByRole("link", { name: /was approved by Asha/ })).toHaveAttribute(
      "href",
      "/knowledge",
    );
  });

  it("marks the news as read", async () => {
    const backend = mockFetch({
      ...sessionAs("knowledge_editor"),
      [BELL]: [
        () => json({ count: 1, items: [NEWS] }),
        () => json({ count: 0, items: [{ ...NEWS, unread: false }] }),
      ],
      [READ]: () => new Response(null, { status: 204 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<NotificationBell />);

    await user.click(await screen.findByRole("button", { name: "Notifications (1 new)" }));
    await user.click(screen.getByRole("button", { name: "Mark all as read" }));

    await screen.findByRole("button", { name: "Notifications" });
    expect(backend.calls(READ)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Mark all as read" })).toBeNull();
  });

  it("offers no 'mark as read' when only things to do are listed", async () => {
    mockFetch({ ...sessionAs("owner"), [BELL]: () => json({ count: 1, items: [WAITING] }) });
    const user = userEvent.setup();
    renderWithProviders(<NotificationBell />);

    await user.click(await screen.findByRole("button", { name: "Notifications (1 new)" }));

    expect(screen.queryByRole("button", { name: "Mark all as read" })).toBeNull();
  });

  it("says when there is nothing new, and closes with Escape", async () => {
    mockFetch({ ...sessionAs("viewer"), [BELL]: () => json({ count: 0, items: [] }) });
    const user = userEvent.setup();
    renderWithProviders(<NotificationBell />);

    const button = await screen.findByRole("button", { name: "Notifications" });
    await waitFor(() => expect(within(button).queryByText("0")).toBeNull());
    await user.click(button);
    expect(await screen.findByText("Nothing new.")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Notifications" })).toBeNull();
  });

  it("is in the top bar for every role", async () => {
    mockFetch({ ...sessionAs("agent"), [BELL]: () => json({ count: 0, items: [] }) });
    renderWithProviders(<AppShell>page</AppShell>);

    expect(await screen.findByRole("button", { name: "Notifications" })).toBeInTheDocument();
  });
});
