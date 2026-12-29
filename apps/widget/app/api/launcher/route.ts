/**
 * GET /api/launcher?key=pk_...  -> what the chat button on a company's website shows
 * (decision 0019): { avatar, logo_url, color }.
 *
 * widget.js runs on the company's own website and reads this from there, so the answer is
 * open to every website (CORS *). It holds only public branding, the same the chat page
 * shows for the key; core is asked with this app's own address, like /api/widget-config.
 * A short cache keeps page loads from asking core every time; the logo link from core lasts
 * longer than that.
 */
import { NextResponse, type NextRequest } from "next/server";

import { publicOrigin } from "@/lib/public-origin";

const coreApiUrl = process.env.CORE_API_URL ?? "http://localhost:8001";

const OPEN = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export type Launcher = {
  avatar: "mascot" | "logo";
  logo_url: string | null;
  color: string | null;
};

function answer(body: unknown, status: number, cache = "no-store") {
  return NextResponse.json(body, { status, headers: { ...OPEN, "Cache-Control": cache } });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: OPEN });
}

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key") ?? "";
  if (!/^pk_[A-Za-z0-9_-]{10,}$/.test(key)) {
    return answer(
      { error: { code: "not_authenticated", message: "A publishable key is needed." } },
      401,
    );
  }
  try {
    const response = await fetch(`${coreApiUrl}/v1/widget/config`, {
      headers: { "X-Publishable-Key": key, Origin: publicOrigin(request) },
      cache: "no-store",
    });
    if (!response.ok) {
      return answer(
        { error: { code: "unavailable", message: "No branding for this key." } },
        response.status,
      );
    }
    const config = await response.json();
    const logo = typeof config.logo_url === "string" && config.logo_url ? config.logo_url : null;
    const color = typeof config.colors?.primary === "string" ? config.colors.primary : null;
    const launcher: Launcher = {
      // Settings from before decision 0039 have no avatar: a logo means the logo
      avatar: config.avatar === "mascot" || !logo ? "mascot" : "logo",
      logo_url: config.avatar === "mascot" ? null : logo,
      color: color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : null,
    };
    return answer(launcher, 200, "public, max-age=300");
  } catch {
    return answer(
      { error: { code: "service_unavailable", message: "The chat is not available right now." } },
      503,
    );
  }
}
