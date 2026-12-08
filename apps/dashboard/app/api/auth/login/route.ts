/**
 * POST /api/auth/login - log in with email and password (F02).
 * The refresh token goes into an httpOnly cookie; the browser gets the access token.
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

  try {
    const { data, error, response } = await serverCore().POST("/v1/auth/login", { body });
    if (!data) return passOn(response, error);

    const { refresh, ...rest } = data;
    const result = NextResponse.json(rest);
    setRefreshCookie(result, request, refresh);
    return result;
  } catch {
    return backendUnavailable();
  }
}
