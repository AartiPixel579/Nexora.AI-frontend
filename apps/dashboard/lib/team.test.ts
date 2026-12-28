import { describe, expect, it } from "vitest";

import { ApiError } from "./errors";
import { canManage, roleLabel, rolesYouCanGive, teamError } from "./team";

const OWNER = { id: "o1", role: "owner" as const };
const ADMIN = { id: "a1", role: "admin" as const };
const active = (id: string, role: "owner" | "admin" | "viewer") => ({ id, role, is_active: true });

describe("team rules (same as the backend)", () => {
  it("only an owner may give the owner role", () => {
    expect(rolesYouCanGive("owner")).toContain("owner");
    expect(rolesYouCanGive("admin")).not.toContain("owner");
    expect(rolesYouCanGive("admin")).toEqual(["admin", "knowledge_editor", "agent"]);
  });

  it("never yourself, never a deactivated teammate, owners only by owners", () => {
    expect(canManage(OWNER, active("o1", "owner"))).toBe(false); // yourself
    expect(canManage(OWNER, active("o2", "owner"))).toBe(true);
    expect(canManage(ADMIN, active("o2", "owner"))).toBe(false);
    expect(canManage(ADMIN, active("v1", "viewer"))).toBe(true);
    expect(canManage(OWNER, { id: "v1", role: "viewer", is_active: false })).toBe(false);
    expect(canManage(null, active("v1", "viewer"))).toBe(false);
  });

  it("labels roles in plain words", () => {
    expect(roleLabel("knowledge_editor")).toBe("Knowledge editor");
    expect(roleLabel("agent")).toBe("Handoff specialist"); // decision 0011
    expect(roleLabel("viewer")).toBe("Viewer (no longer used)");
  });

  it("shows the backend's own text for its rules (409)", () => {
    const keepOwner = new ApiError(
      409,
      "conflict",
      "The company must keep at least one active owner.",
    );
    expect(teamError(keepOwner)).toBe("The company must keep at least one active owner.");
    expect(teamError(new ApiError(403, "permission_denied", "x"))).toBe(
      "Your role is not allowed to do this.",
    );
  });
});
