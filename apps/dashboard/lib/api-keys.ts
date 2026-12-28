"use client";

/** API keys for client companies (F03, backend B11): list, create, edit, rotate, revoke. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PAGE_SIZE, api, type ApiKey, type ApiKeyType } from "./api";
import { unwrap } from "./errors";

export const API_KEYS_KEY = ["api-keys"] as const;

export function useApiKeys(
  { page, includeRevoked }: { page: number; includeRevoked: boolean },
  enabled = true,
) {
  return useQuery({
    queryKey: [...API_KEYS_KEY, { page, includeRevoked }],
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/api-keys", {
          params: { query: { page, page_size: PAGE_SIZE, include_revoked: includeRevoked } },
        }),
      ),
    placeholderData: keepPreviousData, // no flicker when changing page
    enabled,
  });
}

/** After any change, load the list again. */
function useRefreshKeys() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: API_KEYS_KEY });
}

/** The answer contains the full key: show it once, never store it. */
export function useCreateApiKey() {
  const refresh = useRefreshKeys();
  return useMutation({
    mutationFn: async (input: { type: ApiKeyType; name: string; allowed_domains?: string[] }) =>
      unwrap(await api.POST("/v1/api-keys", { body: input })),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

export function useUpdateApiKey() {
  const refresh = useRefreshKeys();
  return useMutation({
    mutationFn: async ({
      id,
      ...change
    }: {
      id: string;
      name?: string;
      allowed_domains?: string[];
    }) => unwrap(await api.PATCH("/v1/api-keys/{id}", { params: { path: { id } }, body: change })),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

/** Revokes the old key and returns a new one (full key shown once). */
export function useRotateApiKey() {
  const refresh = useRefreshKeys();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await api.POST("/v1/api-keys/{id}/rotate", { params: { path: { id } } })),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

export function useRevokeApiKey() {
  const refresh = useRefreshKeys();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await api.POST("/v1/api-keys/{id}/revoke", { params: { path: { id } } })),
    onSettled: refresh, // also after an error (e.g. 409): show the current state
  });
}

/**
 * What the client typed -> a plain host, as the backend wants it:
 * "https://Shop.Example.com/contact" -> "shop.example.com". Returns null if it is not one.
 */
export function toHost(input: string): string | null {
  let value = input.trim().toLowerCase();
  if (!value) return null;
  if (/^[a-z]+:\/\//.test(value)) {
    try {
      value = new URL(value).hostname;
    } catch {
      return null;
    }
  }
  value = value.replace(/\.$/, "");
  const host =
    /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;
  return host.test(value) ? value : null;
}

/**
 * Where the chat is installed (home page and Install, mockup): the websites of the active
 * website (publishable) keys and when one of them was last used by the widget.
 */
export function websiteState(keys: readonly ApiKey[]): {
  live: boolean;
  domains: string[];
  lastUsedAt: string | null;
} {
  const website = keys.filter((key) => key.type === "publishable" && !key.revoked_at);
  const domains = [...new Set(website.flatMap((key) => key.allowed_domains ?? []))];
  const used = website
    .map((key) => key.last_used_at)
    .filter((when): when is string => Boolean(when))
    .sort();
  return { live: website.length > 0, domains, lastUsedAt: used.at(-1) ?? null };
}
