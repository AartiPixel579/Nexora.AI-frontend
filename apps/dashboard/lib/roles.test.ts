import { describe, expect, it } from "vitest";

import { roleCan } from "./roles";

describe("roleCan (same rules as the backend)", () => {
  it.each([
    ["owner", true, true, true, true],
    ["admin", true, true, true, true],
    ["knowledge_editor", false, true, true, false],
    ["viewer", false, true, false, false],
    ["agent", false, false, false, false],
  ] as const)("%s", (role, keys, view, edit, review) => {
    expect(roleCan(role, "manageApiKeys")).toBe(keys);
    expect(roleCan(role, "viewSources")).toBe(view);
    expect(roleCan(role, "editSources")).toBe(edit);
    expect(roleCan(role, "reviewSources")).toBe(review);
  });

  it("allows nothing without a user", () => {
    expect(roleCan(undefined, "viewSources")).toBe(false);
  });
});
