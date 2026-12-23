/**
 * POST /api/auth/change-password - choose a new password (decision 0029).
 * The backend logs out every other login and gives this one new tokens; the new refresh
 * token goes into the httpOnly cookie (like login), the browser gets the access token.
 */
import { NextResponse, type NextRequest } from "next/server";

import {
  backendUnavailable,
  forbiddenOrigin,
  isSameOrigin,
  passOn,
  serverCore,
  setRefreshCookie,
} from "@/lib/server/auth-cookie";

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return forbiddenOrigin();
  const body = await request.json().catch(() => ({}));
  const authorization = request.headers.get("authorization");

  try {
    const { data, error, response } = await serverCore().POST("/v1/auth/change-password", {
      body,
      headers: authorization ? { Authorization: authorization } : undefined,
    });
    if (!data) return passOn(response, error);

    const { refresh, ...rest } = data;
    const result = NextResponse.json(rest);
    setRefreshCookie(result, request, refresh);
    return result;
  } catch {
    return backendUnavailable();
  }
}
