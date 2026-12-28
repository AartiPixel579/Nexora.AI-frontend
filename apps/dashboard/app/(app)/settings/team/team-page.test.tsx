/** Settings > Team (B10): list, add, change role, deactivate, rules, roles. */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import TeamPage from "./page";

const LIST = "GET /api/core/v1/users";
const ME = {
  id: OWNER.id,
  email: OWNER.email,
  name: OWNER.name,
  role: "owner",
  is_active: true,
  created_at: "2026-12-08T10:00:00Z",
  last_login_at: "2026-12-17T09:00:00Z",
};
const RIYA = {
  id: "33333333-3333-3333-3333-333333333333",
  email: "riya@acme.test",
  name: "Riya",
  role: "knowledge_editor",
  is_active: true,
  created_at: "2026-12-17T10:00:00Z",
  last_login_at: null,
};
const page = (items: unknown[]) => json({ page: 1, page_size: 20, total: items.length, items });

describe("Team page", () => {
  it("lists teammates; you cannot change or deactivate yourself", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([ME, RIYA]) });
    renderWithProviders(<TeamPage />);

    const mine = await screen.findByRole("listitem", { name: "Asha" });
    expect(within(mine).getByText("(you)")).toBeInTheDocument();
    expect(within(mine).queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();

    const riya = screen.getByRole("listitem", { name: "Riya" });
    expect(within(riya).getByText("riya@acme.test")).toBeInTheDocument();
    expect(within(riya).getByText("Last login: never")).toBeInTheDocument();
    expect(within(riya).getByRole("combobox", { name: "Role of Riya" })).toHaveValue(
      "knowledge_editor",
    );
  });

  it("asks only for active teammates unless 'show deactivated' is ticked", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([ME]) });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await screen.findByRole("listitem", { name: "Asha" });
    expect(new URL(backend.calls(LIST)[0].url).searchParams.get("is_active")).toBe("true");

    await user.click(screen.getByLabelText("Show deactivated teammates"));
    await screen.findByRole("listitem", { name: "Asha" });
    const last = backend.calls(LIST).at(-1)!;
    expect(new URL(last.url).searchParams.has("is_active")).toBe(false);
  });

  it("does not offer hidden roles, but a teammate keeps their own (decision 0031)", async () => {
    const ARJUN = {
      ...RIYA,
      id: "44444444-4444-4444-4444-444444444444",
      name: "Arjun",
      role: "agent",
    };
    mockFetch({
      ...sessionAs("owner", ["agent_role", "viewer_role"]),
      [LIST]: () => page([ME, RIYA, ARJUN]),
    });
    renderWithProviders(<TeamPage />);

    const riya = await screen.findByRole("combobox", { name: "Role of Riya" });
    const offered = within(riya)
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(offered).toEqual(["Owner", "Admin", "Knowledge editor"]);
    const arjun = screen.getByRole("combobox", { name: "Role of Arjun" });
    expect(arjun).toHaveValue("agent");
    expect(
      screen.queryByText("Answers the chats the assistant hands over to a person."),
    ).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Add teammate" }));
    expect(screen.queryByRole("radio", { name: /^Handoff specialist/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /^Viewer/ })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^Knowledge editor/ })).toBeInTheDocument();
  });

  it("names the roles as in the BRD and never offers Viewer (decision 0011)", async () => {
    const OLD = {
      ...RIYA,
      id: "55555555-5555-5555-5555-555555555555",
      name: "Old viewer",
      role: "viewer",
    };
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([ME, RIYA, OLD]) });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    const riya = await screen.findByRole("combobox", { name: "Role of Riya" });
    expect(
      within(riya)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Owner", "Admin", "Knowledge editor", "Handoff specialist"]);
    // an old account keeps its role until someone changes it
    expect(screen.getByRole("combobox", { name: "Role of Old viewer" })).toHaveValue("viewer");
    expect(screen.getAllByText("Viewer (no longer used)").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Add teammate" }));
    expect(screen.getByRole("radio", { name: /^Handoff specialist/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /^Viewer/ })).not.toBeInTheDocument();
  });

  it("adds a teammate with a role and first password", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([ME]), () => page([ME, RIYA])],
      "POST /api/core/v1/users": () => json(RIYA, 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await user.click(await screen.findByRole("button", { name: "Add teammate" }));
    await user.type(screen.getByLabelText("Name"), "Riya");
    await user.type(screen.getByLabelText("Email"), "riya@acme.test");
    await user.click(screen.getByLabelText(/Knowledge editor/));
    await user.type(screen.getByLabelText("First password"), "Long-enough-1");
    await user.click(screen.getByRole("button", { name: "Add teammate" }));

    expect(await screen.findByText(/Riya was added/)).toBeInTheDocument();
    expect(await backend.calls("POST /api/core/v1/users")[0].json()).toEqual({
      name: "Riya",
      email: "riya@acme.test",
      role: "knowledge_editor",
      password: "Long-enough-1",
    });
    expect(await screen.findByRole("listitem", { name: "Riya" })).toBeInTheDocument();
  });

  it("keeps 'Add teammate' disabled until the password meets every rule", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([ME]) });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await user.click(await screen.findByRole("button", { name: "Add teammate" }));
    await user.type(screen.getByLabelText("Name"), "Riya");
    await user.type(screen.getByLabelText("Email"), "riya@acme.test");
    const password = screen.getByLabelText("First password");
    await user.type(password, "short");
    expect(screen.getByRole("button", { name: "Add teammate" })).toBeDisabled();
    await user.clear(password);
    await user.type(password, "longenough1!"); // no uppercase letter
    expect(screen.getByRole("button", { name: "Add teammate" })).toBeDisabled();
    expect(screen.getByText(/An uppercase letter/)).toHaveTextContent("(missing)");
    await user.type(password, "A");
    expect(screen.getByRole("button", { name: "Add teammate" })).toBeEnabled();
  });

  it("shows field errors from the backend (email already registered)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([ME]),
      "POST /api/core/v1/users": () =>
        apiError(400, "validation_error", { email: ["This email is already registered."] }),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await user.click(await screen.findByRole("button", { name: "Add teammate" }));
    await user.type(screen.getByLabelText("Name"), "Riya");
    await user.type(screen.getByLabelText("Email"), "asha@acme.test");
    await user.type(screen.getByLabelText("First password"), "Long-enough-1");
    await user.click(screen.getByRole("button", { name: "Add teammate" }));

    expect(await screen.findByText("This email is already registered.")).toBeInTheDocument();
  });

  it("an admin cannot give the owner role or manage an owner", async () => {
    mockFetch({
      ...sessionAs("admin"),
      [LIST]: () => page([{ ...ME, id: "o2", name: "Boss" }, RIYA]),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    const boss = await screen.findByRole("listitem", { name: "Boss" });
    expect(within(boss).queryByRole("combobox")).not.toBeInTheDocument();
    expect(within(boss).getByText("Owner")).toBeInTheDocument();

    const select = screen.getByRole("combobox", { name: "Role of Riya" });
    expect(within(select).queryByRole("option", { name: "Owner" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Add teammate" }));
    expect(screen.queryByLabelText(/^Owner/)).not.toBeInTheDocument();
  });

  it("changes a role", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([ME, RIYA]), () => page([ME, { ...RIYA, role: "agent" }])],
      [`PATCH /api/core/v1/users/${RIYA.id}`]: () => json({ ...RIYA, role: "agent" }),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Role of Riya" }),
      "agent",
    );

    expect(await screen.findByText("Riya is now Handoff specialist.")).toBeInTheDocument();
    expect(await backend.calls(`PATCH /api/core/v1/users/${RIYA.id}`)[0].json()).toEqual({
      role: "agent",
    });
  });

  it("shows the backend's rule when a change is refused (keep one owner)", async () => {
    const other = { ...ME, id: "o2", name: "Boss" };
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([ME, other]),
      "PATCH /api/core/v1/users/o2": () =>
        json(
          {
            error: {
              code: "conflict",
              message: "The company must keep at least one active owner.",
              details: {},
            },
          },
          409,
        ),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Role of Boss" }),
      "admin",
    );
    expect(
      await screen.findByText("The company must keep at least one active owner."),
    ).toBeInTheDocument();
  });

  it("deactivates a teammate after confirming", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [() => page([ME, RIYA]), () => page([ME])],
      [`DELETE /api/core/v1/users/${RIYA.id}`]: () => new Response(null, { status: 204 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    const riya = await screen.findByRole("listitem", { name: "Riya" });
    await user.click(within(riya).getByRole("button", { name: "Deactivate" }));
    const dialog = screen.getByRole("dialog", { name: "Deactivate Riya?" });
    await user.click(within(dialog).getByRole("button", { name: "Deactivate" }));

    expect(await screen.findByText("Riya can no longer log in.")).toBeInTheDocument();
    expect(backend.calls(`DELETE /api/core/v1/users/${RIYA.id}`)).toHaveLength(1);
  });

  it.each(["knowledge_editor", "agent", "viewer"] as const)(
    "a %s cannot open the team page",
    async (role) => {
      const backend = mockFetch(sessionAs(role));
      renderWithProviders(<TeamPage />);

      expect(
        await screen.findByText("Only an owner or admin can manage the team."),
      ).toBeInTheDocument();
      expect(backend.calls(LIST)).toHaveLength(0);
    },
  );
});

describe("Team page: passwords and reactivate (decision 0029)", () => {
  it("sets a temporary password that follows the rules", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([ME, RIYA]),
      [`POST /api/core/v1/users/${RIYA.id}/reset-password`]: () =>
        new Response(null, { status: 204 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    const riya = await screen.findByRole("listitem", { name: "Riya" });
    await user.click(within(riya).getByRole("button", { name: "Reset password" }));
    const dialog = screen.getByRole("dialog", { name: "Reset the password of Riya?" });
    const confirm = within(dialog).getByRole("button", { name: "Set temporary password" });
    expect(confirm).toBeDisabled();
    await user.type(within(dialog).getByLabelText("Temporary password"), "Temp#Pass42");
    await user.click(confirm);

    expect(await screen.findByText(/Riya has a temporary password now/)).toBeInTheDocument();
    expect(
      await backend.calls(`POST /api/core/v1/users/${RIYA.id}/reset-password`)[0].json(),
    ).toEqual({ password: "Temp#Pass42" });
  });

  it("reactivates a deactivated teammate with their old role", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([ME, { ...RIYA, is_active: false }]),
      [`POST /api/core/v1/users/${RIYA.id}/reactivate`]: () => json({ ...RIYA, is_active: true }),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    const riya = await screen.findByRole("listitem", { name: "Riya" });
    expect(within(riya).queryByRole("button", { name: "Reset password" })).toBeNull();
    await user.click(within(riya).getByRole("button", { name: "Reactivate" }));

    expect(await screen.findByText(/Riya can log in again as/)).toBeInTheDocument();
    expect(backend.calls(`POST /api/core/v1/users/${RIYA.id}/reactivate`)).toHaveLength(1);
  });

  it("an admin cannot reactivate an owner", async () => {
    mockFetch({
      ...sessionAs("admin"),
      [LIST]: () =>
        page([ME, { ...RIYA, id: "o2", name: "Old Owner", role: "owner", is_active: false }]),
    });
    renderWithProviders(<TeamPage />);

    const owner = await screen.findByRole("listitem", { name: "Old Owner" });
    expect(within(owner).queryByRole("button", { name: "Reactivate" })).toBeNull();
  });

  it("marks teammates who still have a temporary password", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([ME, { ...RIYA, must_change_password: true }]),
    });
    renderWithProviders(<TeamPage />);

    const riya = await screen.findByRole("listitem", { name: "Riya" });
    expect(within(riya).getByText("Temporary password")).toBeInTheDocument();
  });
});
