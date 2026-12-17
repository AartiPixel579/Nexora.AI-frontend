/**
 * GET /api/widget-config?key=pk_...  -> the company's public branding (core: GET /v1/widget/config).
 *
 * core only answers a publishable key from an allowed website (the browser's Origin). The chat
 * page runs on THIS app, so this server route asks core with this app's own address as Origin:
 * the company must list this app's host (e.g. localhost, or the widget's domain) in the key's
 * allowed websites. A plain GET from the browser would send no Origin at all.
 */
import { NextResponse, type NextRequest } from "next/server";

const coreApiUrl = process.env.CORE_API_URL ?? "http://localhost:8001";

/**
 * The address the visitor's browser used for this app (e.g. http://localhost:3001).
 * Not request.nextUrl.origin: in Docker the server listens on 0.0.0.0, so that would say
 * "http://0.0.0.0:3001" and core would refuse the key. The Host header is what the browser sent.
 */
export function publicOrigin(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return request.nextUrl.origin;
  const protocol =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  return `${protocol.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key") ?? "";
  if (!key.startsWith("pk_")) {
    return NextResponse.json(
      { error: { code: "not_authenticated", message: "A publishable key is needed." } },
      { status: 401 },
    );
  }
  try {
    const response = await fetch(`${coreApiUrl}/v1/widget/config`, {
      headers: { "X-Publishable-Key": key, Origin: publicOrigin(request) },
      cache: "no-store",
    });
    const body = await response.json().catch(() => ({}));
    return NextResponse.json(body, { status: response.status });
  } catch {
    return NextResponse.json(
      { error: { code: "service_unavailable", message: "The chat is not available right now." } },
      { status: 503 },
    );
  }
}
