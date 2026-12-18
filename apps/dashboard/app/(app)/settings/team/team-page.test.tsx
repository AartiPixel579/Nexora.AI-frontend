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
    await user.type(screen.getByLabelText("First password"), "long-enough-1");
    await user.click(screen.getByRole("button", { name: "Add teammate" }));

    expect(await screen.findByText(/Riya was added/)).toBeInTheDocument();
    expect(await backend.calls("POST /api/core/v1/users")[0].json()).toEqual({
      name: "Riya",
      email: "riya@acme.test",
      role: "knowledge_editor",
      password: "long-enough-1",
    });
    expect(await screen.findByRole("listitem", { name: "Riya" })).toBeInTheDocument();
  });

  it("keeps 'Add teammate' disabled until the password has 8 characters", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([ME]) });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await user.click(await screen.findByRole("button", { name: "Add teammate" }));
    await user.type(screen.getByLabelText("Name"), "Riya");
    await user.type(screen.getByLabelText("Email"), "riya@acme.test");
    await user.type(screen.getByLabelText("First password"), "short");
    expect(screen.getByRole("button", { name: "Add teammate" })).toBeDisabled();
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
    await user.type(screen.getByLabelText("First password"), "long-enough-1");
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
      [LIST]: [() => page([ME, RIYA]), () => page([ME, { ...RIYA, role: "viewer" }])],
      [`PATCH /api/core/v1/users/${RIYA.id}`]: () => json({ ...RIYA, role: "viewer" }),
    });
    const user = userEvent.setup();
    renderWithProviders(<TeamPage />);

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Role of Riya" }),
      "viewer",
    );

    expect(await screen.findByText("Riya is now Viewer.")).toBeInTheDocument();
    expect(await backend.calls(`PATCH /api/core/v1/users/${RIYA.id}`)[0].json()).toEqual({
      role: "viewer",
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
