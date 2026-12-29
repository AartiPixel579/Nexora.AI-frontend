/** Team > Query types (decision 0035): list, add, edit, delete, who can be a specialist. */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import TeamPage from "@/app/(app)/settings/team/page";

import { QueryTypes } from "./QueryTypes";

const TYPES = "GET /api/core/v1/query-types";
const USERS = "GET /api/core/v1/query-types/specialist-choices";
const PRIYA = { id: "p1", name: "Priya", available: true, online: true };
const ARJUN = { id: "a1", name: "Arjun", available: true, online: false };
const GENERAL = {
  id: "g1",
  name: "General",
  description: "Anything else",
  example: "",
  is_general: true,
  specialists: [],
  open_tickets: 0,
  created_at: "2026-12-28T10:00:00Z",
  updated_at: "2026-12-28T10:00:00Z",
};
const BILLING = {
  ...GENERAL,
  id: "b1",
  name: "Billing",
  description: "Invoices, refunds and payments",
  example: "Where is my refund?",
  is_general: false,
  specialists: [PRIYA, ARJUN],
  open_tickets: 2,
};
/** The backend lists only teammates whose role may answer handed-over chats (0033 update) */
const choice = (id: string, name: string, role: string, role_name: string) => ({
  id,
  name,
  role,
  role_name,
  email: `${id}@acme.test`,
});
const USER_PAGE = json({
  items: [
    choice("p1", "Priya", "agent", "Handoff specialist"),
    choice("o1", "Asha", "owner", "Owner"),
    choice("d1", "Dev", "admin", "Admin"),
  ],
});

describe("Query types", () => {
  it("lists the types with their specialists; General last and not deletable", async () => {
    mockFetch({ ...sessionAs("owner"), [TYPES]: () => json({ items: [GENERAL, BILLING] }) });
    renderWithProviders(<QueryTypes />);

    const items = await screen.findAllByRole("listitem", { name: /General|Billing/ });
    expect(items.map((item) => item.getAttribute("aria-label"))).toEqual(["Billing", "General"]);

    const billing = items[0];
    expect(within(billing).getByText("2 open chats")).toBeInTheDocument();
    expect(within(billing).getByText("e.g. “Where is my refund?”")).toBeInTheDocument();
    expect(within(billing).getByRole("listitem", { name: "Priya, available" })).toBeInTheDocument();
    expect(
      within(billing).getByRole("listitem", { name: "Arjun, available, dashboard closed" }),
    ).toBeInTheDocument();

    const general = items[1];
    expect(
      within(general).getByText("No specialists: the owners answer these chats."),
    ).toBeVisible();
    expect(within(general).queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("adds a type; anyone whose role may answer handed-over chats can be chosen", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [TYPES]: () => json({ items: [GENERAL] }),
      [USERS]: () => USER_PAGE,
      "POST /api/core/v1/query-types": () => json(BILLING, 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<QueryTypes />);

    await user.click(await screen.findByRole("button", { name: "Add query type" }));
    const form = screen.getByRole("form", { name: "New query type" });
    expect(await within(form).findByLabelText(/Priya/)).toBeInTheDocument();
    expect(within(form).getByLabelText(/Asha/)).toBeInTheDocument();
    // an Admin (by default) or any role the owner gave the permission
    expect(within(form).getByLabelText(/Dev/)).toHaveAccessibleName(/Dev\s*Admin/);

    await user.type(within(form).getByLabelText("Name"), " Billing ");
    await user.type(within(form).getByLabelText("What it covers (one line)"), "Refunds");
    await user.click(within(form).getByLabelText(/Priya/));
    await user.click(within(form).getByRole("button", { name: "Save" }));

    expect(await screen.findByText('"Billing" was saved.')).toBeInTheDocument();
    const sent = await backend.calls("POST /api/core/v1/query-types")[0].json();
    expect(sent).toEqual({
      name: "Billing",
      description: "Refunds",
      example: "",
      specialist_ids: ["p1"],
    });
  });

  it("needs a name and a description", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [TYPES]: () => json({ items: [GENERAL] }),
      [USERS]: () => USER_PAGE,
    });
    const user = userEvent.setup();
    renderWithProviders(<QueryTypes />);

    await user.click(await screen.findByRole("button", { name: "Add query type" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByText("Give the type a name.")).toBeInTheDocument();
    expect(screen.getByText("Say in one line what it covers.")).toBeInTheDocument();
    expect(backend.calls("POST /api/core/v1/query-types")).toHaveLength(0);
  });

  it("shows the backend's message for a name already used", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [TYPES]: () => json({ items: [GENERAL] }),
      [USERS]: () => USER_PAGE,
      "POST /api/core/v1/query-types": () =>
        apiError(400, "validation_error", { name: ["A query type with this name exists."] }),
    });
    const user = userEvent.setup();
    renderWithProviders(<QueryTypes />);

    await user.click(await screen.findByRole("button", { name: "Add query type" }));
    await user.type(screen.getByLabelText("Name"), "General");
    await user.type(screen.getByLabelText("What it covers (one line)"), "x");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("A query type with this name exists.")).toBeInTheDocument();
  });

  it("edits a type", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [TYPES]: () => json({ items: [GENERAL, BILLING] }),
      [USERS]: () => USER_PAGE,
      "PATCH /api/core/v1/query-types/b1": () => json({ ...BILLING, description: "Money" }),
    });
    const user = userEvent.setup();
    renderWithProviders(<QueryTypes />);

    const billing = await screen.findByRole("listitem", { name: "Billing" });
    await user.click(within(billing).getByRole("button", { name: "Edit" }));
    const form = screen.getByRole("form", { name: "Edit Billing" });
    const description = within(form).getByLabelText("What it covers (one line)");
    await user.clear(description);
    await user.type(description, "Money");
    await user.click(within(form).getByRole("button", { name: "Save" }));

    await screen.findByText('"Billing" was saved.');
    const sent = await backend.calls("PATCH /api/core/v1/query-types/b1")[0].json();
    expect(sent.description).toBe("Money");
    expect(sent.specialist_ids).toEqual(["p1", "a1"]);
  });

  it("deletes a type after confirming", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [TYPES]: () => json({ items: [GENERAL, BILLING] }),
      "DELETE /api/core/v1/query-types/b1": () => new Response(null, { status: 204 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<QueryTypes />);

    const billing = await screen.findByRole("listitem", { name: "Billing" });
    await user.click(within(billing).getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: 'Delete "Billing"?' });
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(
      await screen.findByText('"Billing" was deleted. Its open chats moved to General.'),
    ).toBeInTheDocument();
    expect(backend.calls("DELETE /api/core/v1/query-types/b1")).toHaveLength(1);
  });

  it("cannot add more than 20", async () => {
    const many = Array.from({ length: 20 }, (_, index) => ({
      ...BILLING,
      id: `t${index}`,
      name: `Type ${index}`,
    }));
    mockFetch({ ...sessionAs("owner"), [TYPES]: () => json({ items: many }) });
    renderWithProviders(<QueryTypes />);

    expect(
      await screen.findByText("You have 20 query types, the most a company can have."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Add query type" })).toBeDisabled();
  });

  it("is not on the Team page while handing over is hidden (decision 0031)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner", ["human_handoff"]),
      [USERS]: () => json({ items: [] }),
    });
    renderWithProviders(<TeamPage />);

    await screen.findByText("Show deactivated teammates");
    expect(screen.queryByText("Query types")).not.toBeInTheDocument();
    expect(backend.calls(TYPES)).toHaveLength(0);
  });
});
