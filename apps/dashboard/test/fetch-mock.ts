/**
 * A fake backend for tests: answers fetch calls by "METHOD /path".
 *
 *   const backend = mockFetch({
 *     "POST /api/auth/login": () => json({ access: "a1" }),
 *   });
 *   ...
 *   expect(backend.calls("POST /api/auth/login")).toHaveLength(1);
 *
 * A call without a handler fails the test loudly (answers 599 and is recorded).
 */
import { vi } from "vitest";

export type Handler = (request: Request) => Response | Promise<Response>;

export function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

export function apiError(status: number, code: string, details: Record<string, unknown> = {}) {
  return json({ error: { code, message: `${code} message`, details, request_id: "r1" } }, status);
}

export function mockFetch(handlers: Record<string, Handler | Handler[]>) {
  const seen: { key: string; request: Request }[] = [];
  const counters: Record<string, number> = {};

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request =
      input instanceof Request && !init
        ? input
        : new Request(
            new URL(String(input instanceof Request ? input.url : input), "http://localhost:3000"),
            init,
          );
    const url = new URL(request.url);
    const key = `${request.method} ${url.pathname}`;
    seen.push({ key, request: request.clone() });

    const handler = handlers[key] ?? handlers[`${request.method} ${url.origin}${url.pathname}`];
    if (!handler) return new Response(`No fake answer for ${key}`, { status: 599 });
    if (Array.isArray(handler)) {
      const index = Math.min(counters[key] ?? 0, handler.length - 1);
      counters[key] = (counters[key] ?? 0) + 1;
      return handler[index](request);
    }
    return handler(request);
  });

  vi.stubGlobal("fetch", fetchMock);

  return {
    fetch: fetchMock,
    /** The requests made for "METHOD /path", in order */
    calls: (key: string) => seen.filter((call) => call.key === key).map((call) => call.request),
    keys: () => seen.map((call) => call.key),
  };
}
