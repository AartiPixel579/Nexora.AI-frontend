/** The backend client for logged-in pages: every call carries the access token (F02). */
import { CORE_PROXY_PREFIX, createCoreClient, type CoreSchemas } from "@nexora/api";

import { authFetch } from "./session";

// In the browser: this app's own address + /api/core (Next.js forwards it to core-service)
const baseUrl =
  typeof window === "undefined"
    ? CORE_PROXY_PREFIX
    : `${window.location.origin}${CORE_PROXY_PREFIX}`;

export const api = createCoreClient(baseUrl, authFetch);

export type Me = CoreSchemas["Me"];
export type Role = CoreSchemas["Role"];
export type TenantSettings = CoreSchemas["TenantSettings"];
export type UpdateTenantSettings = CoreSchemas["UpdateTenantSettingsRequest"];

/** Only these roles may change settings (backend: PATCH /v1/tenant/settings). */
export const SETTINGS_EDITORS: readonly Role[] = ["owner", "admin"];
