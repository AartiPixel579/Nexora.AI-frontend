/** Manage > Roles and permissions (backend decision 0033): owners only. */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import RolesPage from "./page";

const ROLES = "GET /api/core/v1/roles";
const PERMISSIONS = "GET /api/core/v1/permissions";
const LEAD_ID = "55555555-5555-5555-5555-555555555555";

const CATALOGUE = [
  { key: "knowledge.view", group: "Knowledge", label: "See knowledge sources", needs: [] },
  {
    key: "knowledge.edit",
    group: "Knowledge",
    label: "Add and change sources",
    needs: ["knowledge.view"],
  },
  { key: "conversations.view", group: "Conversations", label: "Read conversations", needs: [] },
  { key: "team.manage", group: "Team", label: "Manage the team", needs: [] },
];

const OWNER_ROLE = {
  key: "owner",
  id: null,
  name: "Owner",
  kind: "owner",
  permissions: CATALOGUE.map((item) => item.key),
  is_default: true,
  people: 1,
};
const ADMIN = {
  key: "admin",
  id: null,
  name: "Admin",
  kind: "builtin",
  permissions: ["knowledge.view", "knowledge.edit", "team.manage"],
  is_default: true,
  people: 2,
};
const EDITOR = {
  key: "knowledge_editor",
  id: null,
  name: "Knowledge editor",
  kind: "builtin",
  permissions: ["knowledge.view", "knowledge.edit"],
  is_default: false,
  people: 0,
};
const LEAD = {
  key: LEAD_ID,
  id: LEAD_ID,
  name: "Support lead",
  kind: "custom",
  permissions: ["conversations.view"],
  is_default: false,
  people: 1,
};

function backendWith(handlers: Record<string, () => Response | Response[]> = {}) {
  return mockFetch({
    ...sessionAs("owner"),
    [ROLES]: () => json({ items: [OWNER_ROLE, ADMIN, EDITOR, LEAD] }),
    [PERMISSIONS]: () => json({ items: CATALOGUE }),
    ...handlers,
  });
}

describe("Roles and permissions page", () => {
  it("is for owners only", async () => {
    mockFetch(sessionAs("admin"));
    renderWithProviders(<RolesPage />);

    expect(
      await screen.findByText("Only an owner can change roles and permissions."),
    ).toBeInTheDocument();
  });

  it("lists the roles and ticks what the selected role can do", async () => {
    backendWith();
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);

    const list = await screen.findByRole("navigation", { name: "Roles" });
    expect(within(list).getByRole("button", { name: /Admin.*Default · 2 people/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(within(list).getByRole("button", { name: /Knowledge editor.*Changed/ })).toBeTruthy();
    expect(
      within(list).getByRole("button", { name: /Support lead.*Your role · 1 person/ }),
    ).toBeTruthy();

    expect(screen.getByRole("checkbox", { name: "Manage the team" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Read conversations" })).not.toBeChecked();
    expect(screen.getByText("Also needs: See knowledge sources")).toBeInTheDocument();
    // a ready-made role keeps its name and is already at its defaults
    expect(screen.queryByLabelText("Role name")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reset to defaults" })).not.toBeInTheDocument();

    await user.click(within(list).getByRole("button", { name: /Owner/ }));
    expect(screen.getByText(/Owners can do everything/)).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("saves the ticked permissions; unticking See also unticks Edit", async () => {
    const backend = backendWith({
      "PATCH /api/core/v1/roles/admin": () =>
        json({ ...ADMIN, permissions: ["team.manage", "conversations.view"], is_default: false }),
    });
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);

    await user.click(await screen.findByRole("checkbox", { name: "See knowledge sources" }));
    expect(screen.getByRole("checkbox", { name: "Add and change sources" })).not.toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Read conversations" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText(/Admin is saved/)).toBeInTheDocument();
    expect(await backend.calls("PATCH /api/core/v1/roles/admin")[0].json()).toEqual({
      permissions: ["conversations.view", "team.manage"],
    });
  });

  it("resets a changed ready-made role after confirming", async () => {
    const backend = backendWith({
      "DELETE /api/core/v1/roles/knowledge_editor": () => new Response(null, { status: 204 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);

    const list = await screen.findByRole("navigation", { name: "Roles" });
    await user.click(within(list).getByRole("button", { name: /Knowledge editor/ }));
    await user.click(screen.getByRole("button", { name: "Reset to defaults" }));
    const dialog = within(screen.getByRole("dialog", { name: "Reset Knowledge editor?" }));
    await user.click(dialog.getByRole("button", { name: "Reset to defaults" }));

    expect(
      await screen.findByText("Knowledge editor is back to its default permissions."),
    ).toBeInTheDocument();
    expect(backend.calls("DELETE /api/core/v1/roles/knowledge_editor")).toHaveLength(1);
  });

  it("renames a role you made; it cannot be deleted while someone has it", async () => {
    const backend = backendWith({
      [`PATCH /api/core/v1/roles/${LEAD_ID}`]: () => json({ ...LEAD, name: "Support team" }),
    });
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);

    const list = await screen.findByRole("navigation", { name: "Roles" });
    await user.click(within(list).getByRole("button", { name: /Support lead/ }));
    expect(screen.getByRole("button", { name: "Delete role" })).toBeDisabled();
    expect(screen.getByText(/first give its 1 teammate another role/)).toBeInTheDocument();

    const name = screen.getByLabelText("Role name");
    await user.clear(name);
    await user.type(name, "Support team");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText(/Support team is saved/)).toBeInTheDocument();
    expect(await backend.calls(`PATCH /api/core/v1/roles/${LEAD_ID}`)[0].json()).toEqual({
      name: "Support team",
    });
  });

  it("adds a role starting from another role's permissions", async () => {
    const NEW = { ...LEAD, key: "n1", id: "n1", name: "Trainer", people: 0 };
    const backend = backendWith({ "POST /api/core/v1/roles": () => json(NEW, 201) });
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);

    await user.click(await screen.findByRole("button", { name: "Add role" }));
    await user.type(screen.getByLabelText("Role name"), "Trainer");
    await user.selectOptions(screen.getByLabelText("Start from"), "knowledge_editor");
    await user.click(screen.getByRole("button", { name: "Add role" }));

    expect(await screen.findByText(/Trainer was added/)).toBeInTheDocument();
    expect(await backend.calls("POST /api/core/v1/roles")[0].json()).toEqual({
      name: "Trainer",
      permissions: ["knowledge.view", "knowledge.edit"],
    });
  });

  it("shows the backend's message when a name is taken", async () => {
    backendWith({
      "POST /api/core/v1/roles": () =>
        apiError(400, "validation_error", { name: ["A role with this name already exists."] }),
    });
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />);

    await user.click(await screen.findByRole("button", { name: "Add role" }));
    await user.type(screen.getByLabelText("Role name"), "admin");
    await user.click(screen.getByRole("button", { name: "Add role" }));

    expect(await screen.findByText("A role with this name already exists.")).toBeInTheDocument();
  });
});
