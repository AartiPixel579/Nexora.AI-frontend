// @vitest-environment node
/** What the chat button shows (decision 0019): only public branding, open to every website. */
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GET, OPTIONS } from "./route";

const KEY = "pk_" + "a".repeat(40);
const CONFIG = {
  chatbot_name: "Asha",
  welcome_message: "Hi",
  avatar: "logo",
  logo_url: "https://files.test/logo.png",
  colors: { primary: "#0F7C86", secondary: "#fff", background: "#fff", text: "#111" },
  allowed_domains: ["shop.example.com"],
};

function stubCore(status = 200, body: unknown = CONFIG) {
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

const ask = (key = KEY) =>
  GET(
    new NextRequest(`http://0.0.0.0:3001/api/launcher?key=${key}`, {
      headers: { host: "localhost:3001" },
    }),
  );

afterEach(() => vi.unstubAllGlobals());

describe("GET /api/launcher", () => {
  it("returns only the logo, the choice and the colour, open to every website", async () => {
    const core = stubCore();

    const response = await ask();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      avatar: "logo",
      logo_url: "https://files.test/logo.png",
      color: "#0F7C86",
    });
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    const sent = new Headers(core.mock.calls[0][1]?.headers);
    expect(sent.get("X-Publishable-Key")).toBe(KEY);
    expect(sent.get("Origin")).toBe("http://localhost:3001");
  });

  it("the mascot: no logo, even if core sent one", async () => {
    stubCore(200, { ...CONFIG, avatar: "mascot" });

    expect(await (await ask()).json()).toMatchObject({ avatar: "mascot", logo_url: null });
  });

  it("settings from before the choice: a logo means the logo, none means the mascot", async () => {
    const { avatar: _avatar, ...old } = CONFIG;
    void _avatar;
    stubCore(200, old);
    expect((await (await ask()).json()).avatar).toBe("logo");

    stubCore(200, { ...old, logo_url: null });
    expect((await (await ask()).json()).avatar).toBe("mascot");
  });

  it("ignores a colour that is not #RRGGBB", async () => {
    stubCore(200, { ...CONFIG, colors: { primary: "red;background:url(x)" } });

    expect((await (await ask()).json()).color).toBeNull();
  });

  it("refuses a missing or odd key without asking core", async () => {
    const core = stubCore();

    expect((await ask("sk_secret")).status).toBe(401);
    expect((await ask("pk_<script>")).status).toBe(401);
    expect(core).not.toHaveBeenCalled();
  });

  it("passes core's refusal on, and says so when core is down", async () => {
    stubCore(403, { error: { code: "permission_denied" } });
    const refused = await ask();
    expect(refused.status).toBe(403);
    expect(refused.headers.get("Access-Control-Allow-Origin")).toBe("*");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new Error("down"))),
    );
    expect((await ask()).status).toBe(503);
  });

  it("answers the browser's CORS check", () => {
    const response = OPTIONS();
    expect(response.status).toBe(204);
    expect(response.headers.get("Access-Control-Allow-Methods")).toBe("GET, OPTIONS");
  });
});
