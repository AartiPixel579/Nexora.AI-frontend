/**
 * POST /api/auth/register - sign up a new client company (F02).
 * Calls core-service, keeps the refresh token in an httpOnly cookie and gives the
 * browser only the access token and the new user/company.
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
    const { data, error, response } = await serverCore().POST("/v1/auth/register", { body });
    if (!data) return passOn(response, error);

    const { refresh, ...rest } = data;
    const result = NextResponse.json(rest, { status: 201 });
    setRefreshCookie(result, request, refresh);
    return result;
  } catch {
    return backendUnavailable();
  }
}
