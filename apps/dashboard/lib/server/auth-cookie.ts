/**
 * Server-only helpers for the /api/auth/* routes (F02).
 *
 * The backend gives us two tokens: access (15 minutes) and refresh (7 days).
 * The refresh token is kept in an httpOnly cookie that only these routes can read:
 * the page's JavaScript never sees it, so a malicious script cannot steal it.
 */
import { createCoreClient } from "@nexora/api";
import { NextResponse, type NextRequest } from "next/server";

export const REFRESH_COOKIE = "nexora_refresh";
/** The cookie is only sent to /api/auth/... (refresh and logout), never to other pages. */
const COOKIE_PATH = "/api/auth";
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

/** core-service as seen by this Next.js server (the browser never calls it directly). */
export function serverCore() {
  const baseUrl = process.env.CORE_API_URL ?? "http://localhost:8001";
  return createCoreClient(baseUrl, sendToCore);
}

/**
 * Next.js wraps fetch on the server, and that wrapper loses the body of a Request object.
 * So pass URL, method, headers and body separately; never cache auth calls.
 * (fetch is looked up at call time, so tests can replace it.)
 */
async function sendToCore(request: Request): Promise<Response> {
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  return globalThis.fetch(request.url, {
    method: request.method,
    headers: request.headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    cache: "no-store",
  });
}

function isHttps(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  return (forwarded ?? request.nextUrl.protocol.replace(":", "")) === "https";
}

export function setRefreshCookie(response: NextResponse, request: NextRequest, refresh: string) {
  response.cookies.set(REFRESH_COOKIE, refresh, {
    httpOnly: true,
    sameSite: "strict",
    secure: isHttps(request),
    path: COOKIE_PATH,
    maxAge: SEVEN_DAYS_SECONDS,
  });
}

export function clearRefreshCookie(response: NextResponse, request: NextRequest) {
  response.cookies.set(REFRESH_COOKIE, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: isHttps(request),
    path: COOKIE_PATH,
    maxAge: 0,
  });
}

/**
 * Protection against requests sent from other websites (CSRF): a browser always sends
 * Origin with a POST, and it must be this app's own address.
 */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** An error in the backend's format (platform-common), so the browser handles one shape. */
export function errorResponse(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message, details: {}, request_id: "" } }, { status });
}

export function forbiddenOrigin() {
  return errorResponse(403, "permission_denied", "Request from another website refused.");
}

export function backendUnavailable() {
  return errorResponse(503, "service_unavailable", "The server is not reachable. Try again.");
}

/** Pass the backend's error answer on unchanged (status and body). */
export function passOn(response: Response, error: unknown) {
  if (response.status >= 500 || !error) return backendUnavailable();
  return NextResponse.json(error, { status: response.status });
}
