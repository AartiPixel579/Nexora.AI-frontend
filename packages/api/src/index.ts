/**
 * Typed client for core-service (F01).
 *
 * The types in ./generated/core.ts are generated from the backend's contract
 * (docs/openapi/core.yaml in Nexora.AI-backend), so a call to an endpoint that does not
 * exist, or with a wrong body, is a TypeScript error. Refresh them with:
 *
 *     npm run api:types
 *
 * In the browser the apps call "/api/core/...": Next.js forwards it to core-service
 * (see next.config.ts), so the browser never talks to the backend directly.
 */
import createClient from "openapi-fetch";

import type { components, paths } from "./generated/core";

export type CorePaths = paths;
export type CoreSchemas = components["schemas"];

/** Where the apps' Next.js server forwards backend calls (see next.config.ts). */
export const CORE_PROXY_PREFIX = "/api/core";

export function createCoreClient(baseUrl: string = CORE_PROXY_PREFIX) {
  return createClient<paths>({ baseUrl });
}

export type CoreClient = ReturnType<typeof createCoreClient>;
