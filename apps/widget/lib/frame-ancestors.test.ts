// @vitest-environment node
/** Only the company's websites may show the bubble (frame-ancestors from allowed_domains). */
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { proxy } from "../proxy";
import { NO_FRAMES, allowedDomains, frameAncestors } from "./frame-ancestors";

const KEY = "pk_" + "a".repeat(40);

function stubCore(status: number, body: unknown) {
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

afterEach(() => vi.unstubAllGlobals());

describe("frameAncestors", () => {
  it("lists each website with http and https, any port", () => {
    expect(frameAncestors(["shop.example.com", "localhost"])).toBe(
      "frame-ancestors http://shop.example.com:* https://shop.example.com:* " +
        "http://localhost:* https://localhost:*",
    );
  });

  it("allows no frame at all without websites", () => {
    expect(frameAncestors([])).toBe("frame-ancestors 'none'");
  });

  it("never puts anything but a host name into the header", () => {
    expect(frameAncestors(["shop.com; script-src *", "evil.com *", " Shop.COM "])).toBe(
      "frame-ancestors http://shop.com:* https://shop.com:*",
    );
  });
});

describe("allowedDomains", () => {
  it("asks core as our own chat page and returns the key's websites", async () => {
    const core = stubCore(200, { chatbot_name: "Asha", allowed_domains: ["shop.example.com"] });

    expect(await allowedDomains(KEY, "http://localhost:3001", "http://core:8001")).toEqual([
      "shop.example.com",
    ]);
    const [url, init] = core.mock.calls[0];
    expect(url).toBe("http://core:8001/v1/widget/config");
    expect(init?.headers).toEqual({ "X-Publishable-Key": KEY, Origin: "http://localhost:3001" });
  });

  it("returns none when the key is refused, core is down or the key is not publishable", async () => {
    stubCore(401, { error: { code: "not_authenticated" } });
    expect(await allowedDomains(KEY, "http://localhost:3001", "http://core:8001")).toEqual([]);

    vi.stubGlobal(
      "fetch",
      vi.fn<typeof fetch>(async () => Promise.reject(new Error("down"))),
    );
    expect(await allowedDomains(KEY, "http://localhost:3001", "http://core:8001")).toEqual([]);

    const core = stubCore(200, { allowed_domains: ["x.com"] });
    expect(await allowedDomains("sk_secret", "http://localhost:3001", "http://core")).toEqual([]);
    expect(core).not.toHaveBeenCalled();
  });
});

describe("proxy on the chat page", () => {
  it("inside the bubble: only the key's websites may show it", async () => {
    stubCore(200, { allowed_domains: ["shop.example.com"] });
    const request = new NextRequest(`http://0.0.0.0:3001/c/${KEY}?embed=1`, {
      headers: { host: "localhost:3001" },
    });

    const response = await proxy(request);

    expect(response.headers.get("Content-Security-Policy")).toBe(
      "frame-ancestors http://shop.example.com:* https://shop.example.com:*",
    );
  });

  it("the plain chat link may never be framed (and core is not asked)", async () => {
    const core = stubCore(200, { allowed_domains: ["shop.example.com"] });

    const response = await proxy(new NextRequest(`http://localhost:3001/c/${KEY}`));

    expect(response.headers.get("Content-Security-Policy")).toBe(NO_FRAMES);
    expect(core).not.toHaveBeenCalled();
  });
});
