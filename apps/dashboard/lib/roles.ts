"use client";

/**
 * Who may do what in the dashboard (F02/F03). The backend checks the same rules on every
 * call; this file only decides which pages, links and buttons to show.
 *
 * Decision 0011 (BRD): "agent" is shown as "Handoff specialist"; "viewer" is no longer a
 * dashboard role, so it is given no pages here (the backend still knows the value until the
 * roles work removes it). Forms are not part of the product: the Forms page is gone.
 */
import type { HiddenFeature, Role } from "./api";
import { useAuth } from "./auth";

const RULES = {
  /** See Branding (look, chatbot settings): not knowledge editors (Aarti, 2026-12-24) */
  viewBranding: ["owner", "admin", "agent"],
  /** Change branding and settings (PATCH /v1/tenant/settings) */
  editSettings: ["owner", "admin"],
  /** Knowledge > Settings: see website reading and sources in the chat (decision 0011) */
  viewKnowledgeSettings: ["owner", "admin", "knowledge_editor"],
  /** Website reading limits: crawl depth and pages (tenant settings `crawl`, decision 0025) */
  editWebsiteReading: ["owner"],
  /** Sources under answers in the chat widget (tenant settings `show_sources`, decision 0032) */
  editShowSources: ["owner"],
  /** API keys: list, create, rename, rotate, revoke (/v1/api-keys) */
  manageApiKeys: ["owner", "admin"],
  /** See knowledge sources */
  viewSources: ["owner", "admin", "knowledge_editor"],
  /** Add, rename, new version, delete sources */
  editSources: ["owner", "admin", "knowledge_editor"],
  /** Approve or reject pending sources */
  reviewSources: ["owner", "admin"],
  /** Learned answers: see and edit what handoff specialists offered (/v1/knowledge-candidates) */
  reviewCandidates: ["owner", "admin", "knowledge_editor"],
  /** Approve or reject a learned answer: owner and admin only (backend 0013 update, BRD) */
  approveCandidates: ["owner", "admin"],
  /** Write an answer to an unanswered question; it waits for review (backend 0037) */
  writeAnswers: ["owner", "admin", "knowledge_editor"],
  /** Analytics and plan usage (/v1/analytics/*, /v1/usage, F11) */
  viewAnalytics: ["owner", "admin"],
  /** Chat history with the sources of each answer (chat-service; handoff specialists) */
  viewConversations: ["owner", "agent"],
  /** Team: list, add, change role, deactivate teammates (/v1/users, B10) */
  manageTeam: ["owner", "admin"],
  /** Query types: add, change, delete, choose specialists (/v1/query-types, decision 0035) */
  manageQueryTypes: ["owner", "admin"],
  /** Answer handed-over chats: check-ins, reply (0035); Admins too by default (0033 update) */
  answerHandoffs: ["owner", "admin", "agent"],
  /** The Handoff inbox (/v1/tickets): admins see the tickets but not the chats */
  viewHandoffInbox: ["owner", "admin", "agent"],
  /** Roles and permissions: add roles, tick what each role may do (decision 0033) */
  manageRoles: ["owner"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof RULES;

/** The backend permission (decision 0033, GET /v1/permissions) each one follows. Missing:
 * owners only, whatever the owner ticks. */
const BACKEND: Partial<Record<Permission, string>> = {
  viewBranding: "branding.view",
  editSettings: "branding.edit",
  viewKnowledgeSettings: "knowledge.view",
  manageApiKeys: "api_keys.manage",
  viewSources: "knowledge.view",
  editSources: "knowledge.edit",
  reviewSources: "knowledge.approve",
  reviewCandidates: "learned_answers.review",
  approveCandidates: "learned_answers.approve",
  writeAnswers: "learned_answers.review",
  viewAnalytics: "analytics.view",
  viewConversations: "conversations.view",
  manageTeam: "team.manage",
  manageQueryTypes: "query_types.manage",
  answerHandoffs: "handoff.specialist",
  viewHandoffInbox: "handoff.view",
};

/** Permissions a hidden feature takes away from every role (backend decision 0031). */
const HIDDEN_PERMISSIONS: Partial<Record<HiddenFeature, readonly Permission[]>> = {
  learned_answers: ["reviewCandidates", "approveCandidates", "writeAnswers"],
  human_handoff: ["manageQueryTypes", "answerHandoffs", "viewHandoffInbox"],
};

export function roleCan(
  role: Role | undefined,
  permission: Permission,
  hidden: readonly HiddenFeature[] = [],
  granted?: readonly string[],
): boolean {
  if (hidden.some((feature) => HIDDEN_PERMISSIONS[feature]?.includes(permission))) return false;
  if (role === undefined) return false;
  if (role === "owner") return (RULES[permission] as readonly Role[]).includes(role);
  const backend = BACKEND[permission];
  if (granted && backend) return granted.includes(backend);
  return (RULES[permission] as readonly Role[]).includes(role);
}

/** can("manageApiKeys") for the logged-in user (hidden features count as not allowed). */
export function usePermissions(): (permission: Permission) => boolean {
  const { user } = useAuth();
  return (permission) => roleCan(user?.role, permission, user?.hidden_features, user?.permissions);
}
