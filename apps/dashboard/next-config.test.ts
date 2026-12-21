// @vitest-environment node
/** The /api/core and /api/forms forwarding rules never add a "/" to an API path. */
import { describe, expect, it } from "vitest";

import nextConfig from "./next.config";

type Rule = { source: string; destination: string };

async function rules(): Promise<Rule[]> {
  const rewrites = await nextConfig.rewrites!();
  return Array.isArray(rewrites) ? (rewrites as Rule[]) : [];
}

describe("forwarding to the backend", () => {
  it("has no general trailing-slash rule (Vercel would add '/' to /v1/auth/me)", async () => {
    for (const rule of await rules()) {
      expect(rule.source.endsWith(":path*/")).toBe(false);
      if (rule.destination.endsWith("/")) expect(rule.source).toMatch(/\/health\/$/);
    }
  });

  it("keeps /health/ with its slash and API paths without one", async () => {
    const all = await rules();
    expect(all).toContainEqual({
      source: "/api/core/health/",
      destination: "http://localhost:8001/health/",
    });
    expect(all).toContainEqual({
      source: "/api/core/:path*",
      destination: "http://localhost:8001/:path*",
    });
  });
});
