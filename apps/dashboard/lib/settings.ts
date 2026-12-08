"use client";

/** Loading and saving the company's settings and branding (F02, backend B12). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, type TenantSettings, type UpdateTenantSettings } from "./api";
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
