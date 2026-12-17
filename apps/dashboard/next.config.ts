import type { NextConfig } from "next";

/**
 * The browser calls /api/core/... and /api/forms/... on this app; Next.js forwards them to
 * core-service and forms-service. So the browser never talks to the backend directly (no
 * CORS needed), and the backend addresses are server settings (CORE_API_URL, FORMS_API_URL),
 * not something baked into the page.
 */
const coreApiUrl = process.env.CORE_API_URL ?? "http://localhost:8001";
const formsApiUrl = process.env.FORMS_API_URL ?? "http://localhost:8004";

const nextConfig: NextConfig = {
  transpilePackages: ["@nexora/api"],
  // Pass paths on exactly as written: the backend has both /health/ and /v1/users
  // (no slash), and Next.js would otherwise remove a trailing slash with a redirect.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      // First the paths that end with "/" (e.g. /health/), so the slash is kept
      { source: "/api/core/:path*/", destination: `${coreApiUrl}/:path*/` },
      { source: "/api/core/:path*", destination: `${coreApiUrl}/:path*` },
      { source: "/api/forms/:path*/", destination: `${formsApiUrl}/:path*/` },
      { source: "/api/forms/:path*", destination: `${formsApiUrl}/:path*` },
    ];
  },
};

export default nextConfig;
