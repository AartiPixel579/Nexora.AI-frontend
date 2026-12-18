/**
 * GET /api/widget-config?key=pk_...  -> the company's public branding (core: GET /v1/widget/config).
 *
 * core only answers a publishable key from an allowed website (the browser's Origin). The chat
 * page runs on THIS app, so this server route asks core with this app's own address as Origin;
 * core accepts our own chat page for every key (CHAT_PAGE_HOSTS), so companies list only their
 * own websites. A plain GET from the browser would send no Origin at all.
 */
import { NextResponse, type NextRequest } from "next/server";

import { publicOrigin } from "@/lib/public-origin";

const coreApiUrl = process.env.CORE_API_URL ?? "http://localhost:8001";

export { publicOrigin };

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
