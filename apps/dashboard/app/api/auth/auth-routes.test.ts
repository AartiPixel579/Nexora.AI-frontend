// @vitest-environment node
/**
 * The /api/auth/* routes (F02): the refresh token must only ever live in an httpOnly
 * cookie, and requests from other websites are refused.
 */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";

import { POST as login } from "./login/route";
import { POST as logout } from "./logout/route";
import { POST as refresh } from "./refresh/route";
import { POST as register } from "./register/route";

const CORE = "http://core.test:8001";
const APP = "http://localhost:3000";

function authRequest(
  path: string,
  {
    body,
    origin = APP,
    cookie,
    authorization,
  }: {
    body?: unknown;
    origin?: string | null;
    cookie?: string;
    authorization?: string;
  } = {},
) {
  const headers = new Headers({ host: "localhost:3000", "content-type": "application/json" });
  if (origin) headers.set("origin", origin);
  if (cookie) headers.set("cookie", `nexora_refresh=${cookie}`);
  if (authorization) headers.set("authorization", authorization);
  return new NextRequest(`${APP}${path}`, {
    method: "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function refreshCookie(response: Response): string {
  const header = response.headers.get("set-cookie") ?? "";
  expect(header).toContain("nexora_refresh=");
  return header;
}

const USER = { id: "u1", email: "asha@acme.test", name: "Asha", role: "owner" };

beforeEach(() => {
  process.env.CORE_API_URL = CORE;
});

describe("POST /api/auth/register", () => {
  it("keeps the refresh token in an httpOnly cookie, never in the body", async () => {
    const backend = mockFetch({
      "POST /v1/auth/register": () =>
        json(
          {
            user: USER,
            tenant: { id: "t1", name: "Acme" },
            access: "access-1",
            refresh: "refresh-1",
          },
          201,
        ),
    });
    const body = { company_name: "Acme", name: "Asha", email: USER.email, password: "S3cure-pass" };

    const response = await register(authRequest("/api/auth/register", { body }));

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data).toEqual({ user: USER, tenant: { id: "t1", name: "Acme" }, access: "access-1" });
    expect(JSON.stringify(data)).not.toContain("refresh-1");

    const cookie = refreshCookie(response);
    expect(cookie).toContain("nexora_refresh=refresh-1");
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=strict/i);
    expect(cookie).toContain("Path=/api/auth");
    expect(cookie).toContain("Max-Age=604800");
    expect(cookie).not.toMatch(/Secure/i); // plain http on a laptop

    // The body reached core-service unchanged
    expect(await backend.calls("POST /v1/auth/register")[0].json()).toEqual(body);
  });

  it("marks the cookie Secure behind https (production)", async () => {
    mockFetch({
      "POST /v1/auth/register": () =>
        json({ user: USER, tenant: { id: "t1", name: "Acme" }, access: "a", refresh: "r" }, 201),
    });
    const request = authRequest("/api/auth/register", { body: {} });
    request.headers.set("x-forwarded-proto", "https");

    expect(refreshCookie(await register(request))).toMatch(/Secure/i);
  });

  it("passes the backend's validation errors on unchanged", async () => {
    mockFetch({
      "POST /v1/auth/register": () =>
        apiError(400, "validation_error", { email: ["A user with this email already exists."] }),
    });

    const response = await register(authRequest("/api/auth/register", { body: {} }));

    expect(response.status).toBe(400);
    expect((await response.json()).error.details.email).toEqual([
      "A user with this email already exists.",
    ]);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("refuses a request from another website (CSRF)", async () => {
    const backend = mockFetch({});

    const fromOtherSite = await register(
      authRequest("/api/auth/register", { body: {}, origin: "https://evil.example" }),
    );
    const withoutOrigin = await register(
      authRequest("/api/auth/register", { body: {}, origin: null }),
    );

    expect(fromOtherSite.status).toBe(403);
    expect(withoutOrigin.status).toBe(403);
    expect(backend.fetch).not.toHaveBeenCalled();
  });

  it("answers 503 in the usual error format when core-service is down", async () => {
    mockFetch({ "POST /v1/auth/register": () => Promise.reject(new TypeError("fetch failed")) });

    const response = await register(authRequest("/api/auth/register", { body: {} }));

    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("service_unavailable");
  });
});

describe("POST /api/auth/login", () => {
  it("sets the cookie and returns only access token and user", async () => {
    mockFetch({
      "POST /v1/auth/login": () => json({ access: "access-2", refresh: "refresh-2", user: USER }),
    });

    const response = await login(
      authRequest("/api/auth/login", { body: { email: USER.email, password: "x" } }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ access: "access-2", user: USER });
    expect(refreshCookie(response)).toContain("nexora_refresh=refresh-2");
  });

  it("passes a wrong password (401) on without a cookie", async () => {
    mockFetch({ "POST /v1/auth/login": () => apiError(401, "not_authenticated") });

    const response = await login(authRequest("/api/auth/login", { body: {} }));

    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("POST /api/auth/refresh", () => {
  it("swaps the cookie for a new access token and a new refresh cookie", async () => {
    const backend = mockFetch({
      "POST /v1/auth/refresh": () => json({ access: "access-3", refresh: "refresh-3" }),
    });

    const response = await refresh(authRequest("/api/auth/refresh", { cookie: "refresh-2" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ access: "access-3" });
    expect(refreshCookie(response)).toContain("nexora_refresh=refresh-3");
    expect(await backend.calls("POST /v1/auth/refresh")[0].json()).toEqual({
      refresh: "refresh-2",
    });
  });

  it("answers 401 without calling the backend when there is no cookie", async () => {
    const backend = mockFetch({});

    const response = await refresh(authRequest("/api/auth/refresh"));

    expect(response.status).toBe(401);
    expect(backend.fetch).not.toHaveBeenCalled();
  });

  it("deletes the cookie when the backend says it is expired or revoked", async () => {
    mockFetch({ "POST /v1/auth/refresh": () => apiError(401, "not_authenticated") });

    const response = await refresh(authRequest("/api/auth/refresh", { cookie: "old" }));

    expect(response.status).toBe(401);
    expect(refreshCookie(response)).toContain("Max-Age=0");
  });

  it("keeps the cookie when core-service is only temporarily down", async () => {
    mockFetch({ "POST /v1/auth/refresh": () => apiError(503, "service_unavailable") });

    const response = await refresh(authRequest("/api/auth/refresh", { cookie: "still-good" }));

    expect(response.status).toBe(503);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("POST /api/auth/logout", () => {
  it("revokes the refresh token at the backend and deletes the cookie", async () => {
    const backend = mockFetch({
      "POST /v1/auth/logout": () => new Response(null, { status: 204 }),
    });

    const response = await logout(
      authRequest("/api/auth/logout", { cookie: "refresh-4", authorization: "Bearer access-4" }),
    );

    expect(response.status).toBe(204);
    expect(refreshCookie(response)).toContain("Max-Age=0");
    const call = backend.calls("POST /v1/auth/logout")[0];
    expect(call.headers.get("authorization")).toBe("Bearer access-4");
    expect(await call.json()).toEqual({ refresh: "refresh-4" });
  });

  it("still revokes the session when the access token has expired", async () => {
    const backend = mockFetch({
      "POST /v1/auth/logout": [
        () => apiError(401, "not_authenticated"),
        () => new Response(null, { status: 204 }),
      ],
      "POST /v1/auth/refresh": () => json({ access: "fresh-access", refresh: "fresh-refresh" }),
    });

    await logout(
      authRequest("/api/auth/logout", { cookie: "refresh-5", authorization: "Bearer old" }),
    );

    const second = backend.calls("POST /v1/auth/logout")[1];
    expect(second.headers.get("authorization")).toBe("Bearer fresh-access");
    expect(await second.json()).toEqual({ refresh: "fresh-refresh" });
  });

  it("logs out in the browser even if core-service is down", async () => {
    mockFetch({ "POST /v1/auth/logout": () => Promise.reject(new TypeError("fetch failed")) });

    const response = await logout(authRequest("/api/auth/logout", { cookie: "refresh-6" }));

    expect(response.status).toBe(204);
    expect(refreshCookie(response)).toContain("Max-Age=0");
  });
});

describe("POST /api/auth/change-password", () => {
  it("passes the login on and keeps the new refresh token in the cookie only", async () => {
    const backend = mockFetch({
      "POST /v1/auth/change-password": () =>
        json({ access: "access-2", refresh: "refresh-2", user: USER }),
    });
    const { POST: changePassword } = await import("./change-password/route");

    const response = await changePassword(
      authRequest("/api/auth/change-password", {
        body: { current_password: "Old#Pass1", new_password: "New#Pass1" },
        authorization: "Bearer access-1",
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ access: "access-2", user: USER });
    expect(refreshCookie(response)).toContain("HttpOnly");
    const sent = backend.calls("POST /v1/auth/change-password")[0];
    expect(sent.headers.get("authorization")).toBe("Bearer access-1");
  });

  it("passes the backend's field errors on", async () => {
    mockFetch({
      "POST /v1/auth/change-password": () =>
        apiError(400, "validation_error", { current_password: ["The current password is wrong."] }),
    });
    const { POST: changePassword } = await import("./change-password/route");

    const response = await changePassword(
      authRequest("/api/auth/change-password", { body: {}, authorization: "Bearer a" }),
    );

    expect(response.status).toBe(400);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("refuses requests from other websites", async () => {
    const { POST: changePassword } = await import("./change-password/route");

    const response = await changePassword(
      authRequest("/api/auth/change-password", { body: {}, origin: "https://evil.test" }),
    );

    expect(response.status).toBe(403);
  });
});
