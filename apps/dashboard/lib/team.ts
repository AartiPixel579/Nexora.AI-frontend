"use client";

/**
 * Team (backend B10): the company's dashboard users, their roles, add, deactivate, and
 * (decision 0029) reset a password and reactivate.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PAGE_SIZE, api, type HiddenFeature, type Role } from "./api";
import { ApiError, errorMessage, unwrap } from "./errors";

export const TEAM_KEY = ["team"] as const;

/** The roles you can give, in the order the dashboard shows them, with what each one may do.
 * Names as in the BRD (decision 0011): "agent" is the Handoff specialist; "viewer" is no
 * longer offered. */
export const ROLES: { role: Role; label: string; can: string }[] = [
  { role: "owner", label: "Owner", can: "Everything, including managing owners." },
  {
    role: "admin",
    label: "Admin",
    can: "Everything except managing owners: approve sources, API keys, branding, team.",
  },
  {
    role: "knowledge_editor",
    label: "Knowledge editor",
    can: "Add documents and websites, review learned answers. Cannot approve sources.",
  },
  {
    role: "agent",
    label: "Handoff specialist",
    can: "Answers the chats the assistant hands over to a person.",
  },
];

/** Roles that may still be on old accounts but are never offered (decision 0011). */
const RETIRED_LABELS: Partial<Record<Role, string>> = { viewer: "Viewer (no longer used)" };

export function roleLabel(role: Role): string {
  return ROLES.find((item) => item.role === role)?.label ?? RETIRED_LABELS[role] ?? role;
}

/** Roles switched off on core (decision 0031): nobody can be given them. */
const HIDDEN_ROLES: Partial<Record<HiddenFeature, Role>> = {
  agent_role: "agent",
};

/** Only an owner may give (or take away) the owner role; same rule as the backend. Hidden
 * roles (decision 0031) are never offered. */
export function rolesYouCanGive(
  myRole: Role | undefined,
  hidden: readonly HiddenFeature[] = [],
): Role[] {
  const off = hidden.map((feature) => HIDDEN_ROLES[feature]);
  return ROLES.map((item) => item.role).filter(
    (role) => (myRole === "owner" || role !== "owner") && !off.includes(role),
  );
}

/** May this user change or deactivate that teammate? (never yourself, owners only by owners) */
export function canManage(
  me: { id: string; role: Role } | null | undefined,
  teammate: { id: string; role: Role; is_active: boolean },
): boolean {
  if (!me || me.id === teammate.id || !teammate.is_active) return false;
  return teammate.role !== "owner" || me.role === "owner";
}

/** May this user reactivate that deactivated teammate? (owners only by owners) */
export function canReactivate(
  me: { id: string; role: Role } | null | undefined,
  teammate: { id: string; role: Role; is_active: boolean },
): boolean {
  if (!me || me.id === teammate.id || teammate.is_active) return false;
  return teammate.role !== "owner" || me.role === "owner";
}

/** Team messages: the backend's own text for its rules (409), otherwise the usual ones. */
export function teamError(error: unknown): string {
  if (error instanceof ApiError && error.code === "conflict") return error.message;
  return errorMessage(error);
}

export function useTeam({ page, showDeactivated }: { page: number; showDeactivated: boolean }) {
  return useQuery({
    queryKey: [...TEAM_KEY, { page, showDeactivated }],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/users", {
          params: {
            query: {
              page,
              page_size: PAGE_SIZE,
              ...(showDeactivated ? {} : { is_active: true }),
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

function useRefreshTeam() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TEAM_KEY });
}

export function useAddTeammate() {
  const refresh = useRefreshTeam();
  return useMutation({
    mutationFn: async (input: { name: string; email: string; role: Role; password: string }) =>
      unwrap(await api.POST("/v1/users", { body: input })),
    onSettled: refresh,
  });
}

export function useChangeRole() {
  const refresh = useRefreshTeam();
  return useMutation({
    mutationFn: async ({ id, role }: { id: string; role: Role }) =>
      unwrap(await api.PATCH("/v1/users/{id}", { params: { path: { id } }, body: { role } })),
    onSettled: refresh,
  });
}

export function useDeactivate() {
  const refresh = useRefreshTeam();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/v1/users/{id}", { params: { path: { id } } });
      if (!result.response.ok) unwrap(result);
    },
    onSettled: refresh,
  });
}

/** Set a temporary password: the teammate is logged out and must choose their own. */
export function useResetPassword() {
  const refresh = useRefreshTeam();
  return useMutation({
    mutationFn: async ({ id, password }: { id: string; password: string }) => {
      const result = await api.POST("/v1/users/{id}/reset-password", {
        params: { path: { id } },
        body: { password },
      });
      if (!result.response.ok) unwrap(result);
    },
    onSettled: refresh,
  });
}

/** Give a deactivated teammate access again, with their old role. */
export function useReactivate() {
  const refresh = useRefreshTeam();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await api.POST("/v1/users/{id}/reactivate", { params: { path: { id } } })),
    onSettled: refresh,
  });
}
