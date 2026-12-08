/**
 * POST /api/auth/refresh - a new access token from the refresh cookie (F02).
 * Used after a page reload and when the access token has expired (15 minutes).
 * The backend replaces the refresh token every time, so the cookie is updated too.
 */
import { NextResponse, type NextRequest } from "next/server";

import {
  REFRESH_COOKIE,
  backendUnavailable,
  clearRefreshCookie,
  errorResponse,
  forbiddenOrigin,
  isSameOrigin,
  serverCore,
  setRefreshCookie,
} from "@/lib/server/auth-cookie";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return forbiddenOrigin();

  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh) return errorResponse(401, "not_authenticated", "Not logged in.");

  try {
    const { data, response } = await serverCore().POST("/v1/auth/refresh", {
      body: { refresh },
    });
    if (response.status >= 500) return backendUnavailable();
    if (!data) {
      // Expired or revoked: forget the cookie, the user has to log in again
      const result = errorResponse(401, "not_authenticated", "Please log in again.");
      clearRefreshCookie(result, request);
      return result;
    }

    const result = NextResponse.json({ access: data.access });
    setRefreshCookie(result, request, data.refresh);
    return result;
  } catch {
    return backendUnavailable();
  }
}
