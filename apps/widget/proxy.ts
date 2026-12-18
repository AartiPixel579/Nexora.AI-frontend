/**
 * The chat page (/c/<key>) tells the browser where it may be shown (decision 0010 update):
 *
 * - inside the website bubble (?embed=1): only on the key's allowed websites
 * - the plain chat link: never inside another page
 */
import { NextResponse, type NextRequest } from "next/server";

import { NO_FRAMES, allowedDomains, frameAncestors } from "@/lib/frame-ancestors";
import { publicOrigin } from "@/lib/public-origin";

const coreApiUrl = process.env.CORE_API_URL ?? "http://localhost:8001";

export async function proxy(request: NextRequest) {
  const response = NextResponse.next();
  if (request.nextUrl.searchParams.get("embed") !== "1") {
    response.headers.set("Content-Security-Policy", NO_FRAMES);
    return response;
  }
  const key = decodeURIComponent(request.nextUrl.pathname.split("/")[2] ?? "");
  const domains = await allowedDomains(key, publicOrigin(request), coreApiUrl);
  response.headers.set("Content-Security-Policy", frameAncestors(domains));
  return response;
}

export const config = { matcher: "/c/:key" };
