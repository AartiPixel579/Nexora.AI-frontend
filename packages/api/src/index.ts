/**
 * Typed clients for the backend services (F01: core-service; F08: forms-service).
 *
 * The types in ./generated/*.ts are generated from the backend's contracts
 * (docs/openapi/core.yaml and forms.yaml in Nexora.AI-backend), so a call to an endpoint that
 * does not exist, or with a wrong body, is a TypeScript error. Refresh them with:
 *
 *     npm run api:types
 *
 * In the browser the apps call "/api/core/..." and "/api/forms/...": Next.js forwards them to
 * the services (see next.config.ts), so the browser never talks to the backend directly.
 */
import createClient from "openapi-fetch";

import type { components as coreComponents, paths as corePaths } from "./generated/core";
import type { components as formsComponents, paths as formsPaths } from "./generated/forms";

export type CorePaths = corePaths;
export type CoreSchemas = coreComponents["schemas"];
export type FormsPaths = formsPaths;
export type FormsSchemas = formsComponents["schemas"];

/** Where the apps' Next.js server forwards backend calls (see next.config.ts). */
export const CORE_PROXY_PREFIX = "/api/core";
export const FORMS_PROXY_PREFIX = "/api/forms";

type Fetch = (request: Request) => Promise<Response>;

/**
 * @param baseUrl  "/api/core" in the browser; core-service's address on the server
 * @param fetch    optional: a fetch that adds things (e.g. the login token, F02)
 */
export function createCoreClient(baseUrl: string = CORE_PROXY_PREFIX, fetch?: Fetch) {
  return createClient<corePaths>({ baseUrl, fetch });
}

/** forms-service (form templates, F08). Same login token as core (decision 0023). */
export function createFormsClient(baseUrl: string = FORMS_PROXY_PREFIX, fetch?: Fetch) {
  return createClient<formsPaths>({ baseUrl, fetch });
}

export type CoreClient = ReturnType<typeof createCoreClient>;
export type FormsClient = ReturnType<typeof createFormsClient>;
