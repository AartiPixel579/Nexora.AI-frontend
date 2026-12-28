"use client";

/**
 * Roles and permissions (backend decision 0033): the owner decides what each role may do,
 * adds roles of their own and resets the ready-made ones (Admin, Knowledge editor, Handoff
 * specialist) to their defaults. The Owner role always has everything.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, type CompanyRole, type PermissionInfo } from "./api";
import { ApiError, errorMessage, unwrap } from "./errors";
import { TEAM_KEY } from "./team";

export type { CompanyRole, PermissionInfo };

export const ROLES_KEY = ["company-roles"] as const;
const PERMISSIONS_KEY = ["permissions"] as const;

/** Most roles an owner can add (same limit as the backend). */
export const MAX_ROLES = 20;

/** The company's roles: Owner, the ready-made ones, then the owner's own. */
export function useCompanyRoles(enabled = true) {
  return useQuery({
    queryKey: ROLES_KEY,
    queryFn: async () => unwrap(await api.GET("/v1/roles")),
    enabled,
  });
}

/** Everything an owner can tick, in the order the backend lists it. */
export function usePermissionCatalogue(enabled = true) {
  return useQuery({
    queryKey: PERMISSIONS_KEY,
    queryFn: async () => unwrap(await api.GET("/v1/permissions")),
    enabled,
    staleTime: Infinity,
  });
}

/** Permissions grouped as the backend groups them (Knowledge, Handoff, Team, …). */
export function groupPermissions(
  permissions: readonly PermissionInfo[],
): { group: string; items: PermissionInfo[] }[] {
  const groups: { group: string; items: PermissionInfo[] }[] = [];
  for (const permission of permissions) {
    const found = groups.find((item) => item.group === permission.group);
    if (found) found.items.push(permission);
    else groups.push({ group: permission.group, items: [permission] });
  }
  return groups;
}

/**
 * Tick or untick one permission, keeping the rules the backend checks: ticking adds what it
 * needs (Edit needs See), unticking removes what needs it.
 */
export function togglePermission(
  current: readonly string[],
  key: string,
  catalogue: readonly PermissionInfo[],
): string[] {
  const set = new Set(current);
  if (set.has(key)) {
    const remove = (target: string) => {
      set.delete(target);
      for (const other of catalogue)
        if (other.needs.includes(target) && set.has(other.key)) remove(other.key);
    };
    remove(key);
  } else {
    const add = (target: string) => {
      set.add(target);
      for (const need of catalogue.find((item) => item.key === target)?.needs ?? []) add(need);
    };
    add(key);
  }
  return catalogue.map((item) => item.key).filter((item) => set.has(item));
}

export function samePermissions(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

/** Role messages: the backend's own text for its rules (409, 400 on name), else the usual. */
export function roleError(error: unknown): string {
  if (error instanceof ApiError && error.code === "conflict") return error.message;
  if (error instanceof ApiError && error.fields.name) return error.fields.name;
  if (error instanceof ApiError && error.fields.permissions) return error.fields.permissions;
  return errorMessage(error);
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ROLES_KEY }),
      queryClient.invalidateQueries({ queryKey: TEAM_KEY }),
    ]);
}

export function useCreateRole() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (body: { name: string; permissions: string[] }) =>
      unwrap(await api.POST("/v1/roles", { body })),
    onSettled: refresh,
  });
}

export function useUpdateRole() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ key, ...body }: { key: string; name?: string; permissions?: string[] }) =>
      unwrap(await api.PATCH("/v1/roles/{key}", { params: { path: { key } }, body })),
    onSettled: refresh,
  });
}

/** A role the owner added: deleted (only when nobody has it). A ready-made one: defaults. */
export function useDeleteRole() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (key: string) => {
      const result = await api.DELETE("/v1/roles/{key}", { params: { path: { key } } });
      if (!result.response.ok) unwrap(result);
    },
    onSettled: refresh,
  });
}
