import type { NextRequest } from "next/server";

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
