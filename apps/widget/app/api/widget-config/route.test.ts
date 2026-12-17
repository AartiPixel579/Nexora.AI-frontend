// @vitest-environment node
/** The branding route asks core with the address the visitor's browser used (not 0.0.0.0). */
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const KEY = "pk_" + "a".repeat(40);

function stubCore(status = 200, body: unknown = { chatbot_name: "Asha" }) {
  const fetchMock = vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function sentOrigin(fetchMock: ReturnType<typeof stubCore>): string | null {
  return new Headers(fetchMock.mock.calls[0][1]?.headers).get("Origin");
}

describe("GET /api/widget-config", () => {
  it("sends the browser's address as Origin, even when the server listens on 0.0.0.0", async () => {
    const core = stubCore();
    // Docker: the server sees http://0.0.0.0:3001, the browser used localhost:3001
    const request = new NextRequest(`http://0.0.0.0:3001/api/widget-config?key=${KEY}`, {
      headers: { host: "localhost:3001" },
    });

    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ chatbot_name: "Asha" });
    expect(sentOrigin(core)).toBe("http://localhost:3001");
    expect(new Headers(core.mock.calls[0][1]?.headers).get("X-Publishable-Key")).toBe(KEY);
  });

  it("uses the forwarded host and protocol behind a proxy (production)", async () => {
    const core = stubCore();
    const request = new NextRequest(`http://10.0.0.5:3001/api/widget-config?key=${KEY}`, {
      headers: {
        host: "10.0.0.5:3001",
        "x-forwarded-host": "chat.nexora.ai",
        "x-forwarded-proto": "https",
      },
    });

    await GET(request);

    expect(sentOrigin(core)).toBe("https://chat.nexora.ai");
  });

  it("passes core's refusal on (e.g. 403 when the host is not allowed)", async () => {
    stubCore(403, { error: { code: "permission_denied", message: "Not allowed." } });
    const request = new NextRequest(`http://localhost:3001/api/widget-config?key=${KEY}`);

    expect((await GET(request)).status).toBe(403);
  });

  it("refuses a missing or non-publishable key without calling core", async () => {
    const core = stubCore();

    const response = await GET(new NextRequest("http://localhost:3001/api/widget-config?key=sk_x"));

    expect(response.status).toBe(401);
    expect(core).not.toHaveBeenCalled();
  });
});
