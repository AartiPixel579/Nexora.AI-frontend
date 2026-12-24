"use client";

/**
 * Who may do what in the dashboard (F02/F03). The backend checks the same rules on every
 * call; this file only decides which pages, links and buttons to show.
 */
import type { HiddenFeature, Role } from "./api";
import { useAuth } from "./auth";

const RULES = {
  /** See Branding (look, chatbot settings): not knowledge editors (Aarti, 2026-12-24) */
  viewBranding: ["owner", "admin", "agent", "viewer"],
  /** Change branding and settings (PATCH /v1/tenant/settings) */
  editSettings: ["owner", "admin"],
  /** Website reading limits: crawl depth and pages (tenant settings `crawl`, decision 0025) */
  editWebsiteReading: ["owner"],
  /** Sources under answers in the chat widget (tenant settings `show_sources`, decision 0032) */
  editShowSources: ["owner"],
  /** API keys: list, create, rename, rotate, revoke (/v1/api-keys) */
  manageApiKeys: ["owner", "admin"],
  /** See knowledge sources */
  viewSources: ["owner", "admin", "knowledge_editor", "viewer"],
  /** Add, rename, new version, delete sources */
  editSources: ["owner", "admin", "knowledge_editor"],
  /** Approve or reject pending sources */
  reviewSources: ["owner", "admin"],
  /** Review answers that agents offered as knowledge (/v1/knowledge-candidates, F07) */
  reviewCandidates: ["owner", "admin", "knowledge_editor"],
  /** Analytics and plan usage (/v1/analytics/*, /v1/usage, F11) */
  viewAnalytics: ["owner", "admin", "viewer"],
  /** See form templates (GET /v1/forms/templates: every role, F08) */
  viewForms: ["owner", "admin", "knowledge_editor", "agent", "viewer"],
  /** Create, change, archive form templates and see their document */
  manageForms: ["owner", "admin"],
  /** Chat history with the sources of each answer (chat-service; agents for handoffs) */
  viewConversations: ["owner", "agent"],
  /** Team: list, add, change role, deactivate teammates (/v1/users, B10) */
  manageTeam: ["owner", "admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof RULES;

/** Permissions a hidden feature takes away from every role (backend decision 0031). */
const HIDDEN_PERMISSIONS: Partial<Record<HiddenFeature, readonly Permission[]>> = {
  forms: ["viewForms", "manageForms"],
  learned_answers: ["reviewCandidates"],
};

export function roleCan(
  role: Role | undefined,
  permission: Permission,
  hidden: readonly HiddenFeature[] = [],
): boolean {
  if (hidden.some((feature) => HIDDEN_PERMISSIONS[feature]?.includes(permission))) return false;
  return role !== undefined && (RULES[permission] as readonly Role[]).includes(role);
}

/** can("manageApiKeys") for the logged-in user (hidden features count as not allowed). */
export function usePermissions(): (permission: Permission) => boolean {
  const { user } = useAuth();
  return (permission) => roleCan(user?.role, permission, user?.hidden_features);
}
