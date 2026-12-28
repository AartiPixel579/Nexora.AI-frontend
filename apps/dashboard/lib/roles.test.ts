import { describe, expect, it } from "vitest";

import { roleCan } from "./roles";

describe("roleCan (same rules as the backend)", () => {
  it.each([
    ["owner", true, true, true, true, true, true],
    ["admin", true, true, true, true, true, true],
    ["knowledge_editor", false, true, true, false, true, false],
    ["agent", false, false, false, false, false, false],
    // no longer a dashboard role (decision 0011): nothing
    ["viewer", false, false, false, false, false, false],
  ] as const)("%s", (role, keys, view, edit, review, candidates, analytics) => {
    expect(roleCan(role, "manageApiKeys")).toBe(keys);
    // website reading limits (crawl, 0025): the owner only
    expect(roleCan(role, "editWebsiteReading")).toBe(role === "owner");
    // sources in the chat (show_sources, 0032): the owner only
    expect(roleCan(role, "editShowSources")).toBe(role === "owner");
    expect(roleCan(role, "viewSources")).toBe(view);
    expect(roleCan(role, "editSources")).toBe(edit);
    expect(roleCan(role, "reviewSources")).toBe(review);
    expect(roleCan(role, "reviewCandidates")).toBe(candidates);
    // knowledge editors edit learned answers, owners and admins decide (backend 0013 update)
    expect(roleCan(role, "approveCandidates")).toBe(review);
    expect(roleCan(role, "viewAnalytics")).toBe(analytics);
    // Knowledge > Settings: owner, admin and knowledge editors look; only the owner changes
    expect(roleCan(role, "viewKnowledgeSettings")).toBe(view);
    expect(roleCan(role, "viewBranding")).toBe(["owner", "admin", "agent"].includes(role));
    expect(roleCan(role, "manageTeam")).toBe(keys); // same roles as API keys: owner, admin
    // chat history: owners, and agents for handoffs
    expect(roleCan(role, "viewConversations")).toBe(role === "owner" || role === "agent");
  });

  it("a hidden feature is allowed to nobody, not even the owner (decision 0031)", () => {
    expect(roleCan("owner", "reviewCandidates", ["learned_answers"])).toBe(false);
    expect(roleCan("owner", "approveCandidates", ["learned_answers"])).toBe(false);
    expect(roleCan("owner", "viewSources", ["forms", "learned_answers"])).toBe(true);
  });

  it("allows nothing without a user", () => {
    expect(roleCan(undefined, "viewSources")).toBe(false);
  });

  it("follows the permissions the owner gave the role (decision 0033)", () => {
    // an admin the owner let read conversations, and took API keys from
    const admin = ["conversations.view", "knowledge.view"];
    expect(roleCan("admin", "viewConversations", [], admin)).toBe(true);
    expect(roleCan("admin", "manageApiKeys", [], admin)).toBe(false);
    // a role the owner created
    expect(roleCan("custom", "viewSources", [], ["knowledge.view"])).toBe(true);
    expect(roleCan("custom", "editSources", [], ["knowledge.view"])).toBe(false);
    // owners only, whatever is ticked
    expect(roleCan("admin", "manageRoles", [], ["team.manage"])).toBe(false);
    expect(roleCan("admin", "editWebsiteReading", [], ["branding.edit"])).toBe(false);
    expect(roleCan("owner", "manageRoles", [], [])).toBe(true);
    // a hidden feature still wins
    expect(
      roleCan("custom", "reviewCandidates", ["learned_answers"], ["learned_answers.review"]),
    ).toBe(false);
    // a session from before permissions: the defaults
    expect(roleCan("custom", "viewSources")).toBe(false);
  });
});
