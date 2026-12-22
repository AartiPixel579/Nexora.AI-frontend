"use client";

/** Loading and saving the company's settings and branding (F02, backend B12). */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PAGE_SIZE, api, type TenantSettings, type UpdateTenantSettings } from "./api";
import { unwrap } from "./errors";

export const SETTINGS_KEY = ["tenant-settings"] as const;

export function useTenantSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => unwrap(await api.GET("/v1/tenant/settings")),
  });
}

/**
 * Save a change. The body must contain expected_version (the version the user was
 * editing); if someone else saved in between, the backend answers 409 "conflict".
 */
export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: UpdateTenantSettings) =>
      unwrap(await api.PATCH("/v1/tenant/settings", { body: change })),
    onSuccess: (saved: TenantSettings) => queryClient.setQueryData(SETTINGS_KEY, saved),
  });
}

export const SETTINGS_HISTORY_KEY = ["tenant-settings", "history"] as const;

/** Every saved version, newest first (owners and admins; backend B12). */
export function useSettingsHistory(page: number) {
  return useQuery({
    queryKey: [...SETTINGS_HISTORY_KEY, page],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/tenant/settings/versions", {
          params: { query: { page, page_size: PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

/** One old version with its full settings (only loaded when someone opens it). */
export function useSettingsVersion(version: number | null) {
  return useQuery({
    queryKey: [...SETTINGS_HISTORY_KEY, "version", version],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/tenant/settings/versions/{version}", {
          params: { path: { version: version! } },
        }),
      ),
    enabled: version !== null,
  });
}

/**
 * Go back to an old version. History is never rewritten: the backend saves a NEW version that
 * copies the old one (restored_from = the old number).
 */
export function useRollbackSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (version: number) =>
      unwrap(
        await api.POST("/v1/tenant/settings/versions/{version}/rollback", {
          params: { path: { version } },
          body: { change_note: `Back to version ${version}` },
        }),
      ),
    onSuccess: (saved: TenantSettings) => {
      queryClient.setQueryData(SETTINGS_KEY, saved);
      void queryClient.invalidateQueries({ queryKey: SETTINGS_HISTORY_KEY });
    },
  });
}
