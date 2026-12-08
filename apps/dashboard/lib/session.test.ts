/** The access token in memory and the "401 -> refresh once -> retry" rule (F02). */
import { describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";

import { authFetch, getAccessToken, refreshAccessToken, setAccessToken } from "./session";

const ME = "http://localhost:3000/api/core/v1/auth/me";

describe("authFetch", () => {
  it("sends the access token as a Bearer header", async () => {
    const backend = mockFetch({ "GET /api/core/v1/auth/me": () => json({ ok: true }) });
    setAccessToken("token-1");

    await authFetch(new Request(ME));

    expect(backend.calls("GET /api/core/v1/auth/me")[0].headers.get("authorization")).toBe(
      "Bearer token-1",
    );
  });

  it("on 401 gets a new token once and repeats the call with it", async () => {
    const backend = mockFetch({
      "GET /api/core/v1/auth/me": [
        () => apiError(401, "not_authenticated"),
        () => json({ ok: true }),
      ],
      "POST /api/auth/refresh": () => json({ access: "token-2" }),
    });
    setAccessToken("expired");

    const response = await authFetch(new Request(ME));

    expect(response.status).toBe(200);
    expect(getAccessToken()).toBe("token-2");
    const calls = backend.calls("GET /api/core/v1/auth/me");
    expect(calls.map((call) => call.headers.get("authorization"))).toEqual([
      "Bearer expired",
      "Bearer token-2",
    ]);
  });

  it("repeats a POST with its body", async () => {
    const backend = mockFetch({
      "PATCH /api/core/v1/tenant/settings": [
        () => apiError(401, "not_authenticated"),
        () => json({ version: 2 }),
      ],
      "POST /api/auth/refresh": () => json({ access: "token-3" }),
    });

    await authFetch(
      new Request("http://localhost:3000/api/core/v1/tenant/settings", {
        method: "PATCH",
        body: JSON.stringify({ expected_version: 1 }),
      }),
    );

    const retried = backend.calls("PATCH /api/core/v1/tenant/settings")[1];
    expect(await retried.json()).toEqual({ expected_version: 1 });
  });

  it("logs out when the session cannot be renewed", async () => {
    mockFetch({
      "GET /api/core/v1/auth/me": () => apiError(401, "not_authenticated"),
      "POST /api/auth/refresh": () => apiError(401, "not_authenticated"),
    });
    setAccessToken("expired");

    const response = await authFetch(new Request(ME));

    expect(response.status).toBe(401);
    expect(getAccessToken()).toBeNull();
  });
});

describe("refreshAccessToken", () => {
  it("shares one request between calls at the same time", async () => {
    // The backend replaces the refresh token on every use: two parallel refreshes
    // would make the second one fail and log the user out.
    const backend = mockFetch({ "POST /api/auth/refresh": () => json({ access: "token-4" }) });

    const results = await Promise.all([refreshAccessToken(), refreshAccessToken()]);

    expect(results).toEqual(["token-4", "token-4"]);
    expect(backend.calls("POST /api/auth/refresh")).toHaveLength(1);
  });

  it("keeps the user logged in when the server is only temporarily down", async () => {
    mockFetch({ "POST /api/auth/refresh": () => apiError(503, "service_unavailable") });
    setAccessToken("still-valid");

    expect(await refreshAccessToken()).toBeNull();
    expect(getAccessToken()).toBe("still-valid");
  });
});
