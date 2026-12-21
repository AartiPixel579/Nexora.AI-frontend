import type { NextConfig } from "next";

/**
 * The browser calls /api/core/... and /api/chat/... on this app; Next.js forwards them to
 * core-service and chat-service. So the browser never talks to the backend directly (no
 * CORS needed), and the backend addresses are server settings (CORE_API_URL, CHAT_API_URL),
 * not something baked into the page.
 */
const coreApiUrl = process.env.CORE_API_URL ?? "http://localhost:8001";
const chatApiUrl = process.env.CHAT_API_URL ?? "http://localhost:8002";

const nextConfig: NextConfig = {
  transpilePackages: ["@nexora/api"],
  // Pass paths on exactly as written: the backend has both /health/ and /v1/users
  // (no slash), and Next.js would otherwise remove a trailing slash with a redirect.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      // /health/ is the only backend path that ends with "/": forward exactly that one. A
      // general "/api/core/:path*/" rule also matched /api/core/v1/auth/me on Vercel (where the
      // trailing slash of a rule is optional) and sent /v1/auth/me/ to core: 404.
      { source: "/api/core/health/", destination: `${coreApiUrl}/health/` },
      { source: "/api/core/:path*", destination: `${coreApiUrl}/:path*` },
      { source: "/api/chat/:path*", destination: `${chatApiUrl}/:path*` },
    ];
  },
  async headers() {
    return [
      // widget.js is loaded by our clients' websites: allow it everywhere, cache briefly
      {
        source: "/widget.js",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=300" },
        ],
      },
    ];
  },
};

export default nextConfig;
