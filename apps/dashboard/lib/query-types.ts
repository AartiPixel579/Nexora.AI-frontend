"use client";

/**
 * Query types (backend decision 0035): the kinds of questions the assistant hands over to a
 * person ("Billing", "Technical"), each answered by its specialists. "General" exists in
 * every company and cannot be deleted; while it has no specialists, the owners answer it.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, type QueryType, type Role, type User } from "./api";
import { ApiError, errorMessage, unwrap } from "./errors";

export const QUERY_TYPES_KEY = ["query-types"] as const;
/** At most this many types per company (the backend says the same with a 409) */
export const MAX_QUERY_TYPES = 20;
/** Who can be a specialist: owners and Handoff specialists (admins cannot read chats) */
export const SPECIALIST_ROLES: readonly Role[] = ["owner", "agent"];

export type QueryTypeInput = {
  name: string;
  description: string;
  example: string;
  specialist_ids: string[];
};

export function useQueryTypes(enabled = true) {
  return useQuery({
    queryKey: QUERY_TYPES_KEY,
    queryFn: async () => unwrap(await api.GET("/v1/query-types")).items,
    enabled,
  });
}

/** Active owners and Handoff specialists, to choose from (the first 100 teammates). */
export function useSpecialistChoices(enabled = true) {
  return useQuery({
    queryKey: ["team", "specialist-choices"],
    queryFn: async () => {
      const page = unwrap(
        await api.GET("/v1/users", {
          params: { query: { page: 1, page_size: 100, is_active: true } },
        }),
      );
      return page.items.filter((user: User) => SPECIALIST_ROLES.includes(user.role));
    },
    enabled,
  });
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: QUERY_TYPES_KEY });
}

export function useCreateQueryType() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (input: QueryTypeInput) =>
      unwrap(await api.POST("/v1/query-types", { body: input })),
    onSettled: refresh,
  });
}

export function useUpdateQueryType() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, ...input }: QueryTypeInput & { id: string }) =>
      unwrap(await api.PATCH("/v1/query-types/{id}", { params: { path: { id } }, body: input })),
    onSettled: refresh,
  });
}

export function useDeleteQueryType() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await api.DELETE("/v1/query-types/{id}", { params: { path: { id } } });
      if (!result.response.ok) unwrap(result);
    },
    onSettled: refresh,
  });
}

/** The backend's own words for its rules (409: General, the limit), otherwise the usual. */
export function queryTypeError(error: unknown): string {
  if (error instanceof ApiError && error.code === "conflict") return error.message;
  return errorMessage(error);
}

/** "Priya (online)", "Asha (away)" - for the list and screen readers. */
export function specialistState(specialist: { available: boolean; online: boolean }): string {
  if (specialist.available && specialist.online) return "available";
  if (specialist.available) return "available, dashboard closed";
  return "away";
}

/** Sort: General last, the others by name. */
export function sortTypes(types: QueryType[]): QueryType[] {
  return [...types].sort((a, b) =>
    a.is_general === b.is_general ? a.name.localeCompare(b.name) : a.is_general ? 1 : -1,
  );
}
