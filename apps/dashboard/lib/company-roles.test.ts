/** Tick-box rules of Roles and permissions (decision 0033): the same "needs" the backend checks. */
import { describe, expect, it } from "vitest";

import { groupPermissions, samePermissions, togglePermission } from "./company-roles";

const CATALOGUE = [
  { key: "knowledge.view", group: "Knowledge", label: "See sources", needs: [] },
  { key: "knowledge.edit", group: "Knowledge", label: "Edit sources", needs: ["knowledge.view"] },
  { key: "knowledge.approve", group: "Knowledge", label: "Approve", needs: ["knowledge.view"] },
  { key: "handoff.reply", group: "Handoff", label: "Reply", needs: [] },
  { key: "handoff.all", group: "Handoff", label: "See all", needs: [] },
  {
    key: "handoff.manage",
    group: "Handoff",
    label: "Manage",
    needs: ["handoff.reply", "handoff.all"],
  },
];

describe("togglePermission", () => {
  it("ticking a permission ticks what it needs", () => {
    expect(togglePermission([], "knowledge.edit", CATALOGUE)).toEqual([
      "knowledge.view",
      "knowledge.edit",
    ]);
    expect(togglePermission([], "handoff.manage", CATALOGUE)).toEqual([
      "handoff.reply",
      "handoff.all",
      "handoff.manage",
    ]);
  });

  it("unticking a permission unticks what needs it", () => {
    const all = CATALOGUE.map((item) => item.key);
    expect(togglePermission(all, "knowledge.view", CATALOGUE)).toEqual([
      "handoff.reply",
      "handoff.all",
      "handoff.manage",
    ]);
    expect(togglePermission(all, "handoff.manage", CATALOGUE)).toEqual([
      "knowledge.view",
      "knowledge.edit",
      "knowledge.approve",
      "handoff.reply",
      "handoff.all",
    ]);
  });
});

describe("helpers", () => {
  it("groups permissions in the backend's order", () => {
    expect(groupPermissions(CATALOGUE).map((item) => [item.group, item.items.length])).toEqual([
      ["Knowledge", 3],
      ["Handoff", 3],
    ]);
  });

  it("compares permission lists in any order", () => {
    expect(samePermissions(["a", "b"], ["b", "a"])).toBe(true);
    expect(samePermissions(["a"], ["a", "b"])).toBe(false);
  });
});
