/**
 * POST /api/auth/logout - log out (F02).
 * Tells the backend to revoke the refresh token, then deletes the cookie. The cookie is
 * deleted even if the backend call fails, so the browser is always logged out.
 */
import { NextResponse, type NextRequest } from "next/server";

import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  forbiddenOrigin,
  isSameOrigin,
  serverCore,
} from "@/lib/server/auth-cookie";

async function revoke(refresh: string, authorization: string | null) {
  const core = serverCore();
  const headers = authorization ? { Authorization: authorization } : undefined;
  const first = await core.POST("/v1/auth/logout", { body: { refresh }, headers });
  if (first.response.status !== 401) return;

  // The access token had expired: get a fresh pair, then revoke that refresh token
  const renewed = await core.POST("/v1/auth/refresh", { body: { refresh } });
  if (!renewed.data) return; // already expired or revoked: nothing left to revoke
  await core.POST("/v1/auth/logout", {
    body: { refresh: renewed.data.refresh },
    headers: { Authorization: `Bearer ${renewed.data.access}` },
  });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return forbiddenOrigin();

  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refresh) {
    try {
      await revoke(refresh, request.headers.get("authorization"));
    } catch {
      // Backend not reachable: still log out in this browser
    }
  }

  const result = new NextResponse(null, { status: 204 });
  clearRefreshCookie(result, request);
  return result;
}
