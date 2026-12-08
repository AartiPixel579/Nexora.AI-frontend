import { describe, expect, it } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";

import { LOGO_MAX_BYTES, checkLogoFile, uploadLogo } from "./logo";
import { setAccessToken } from "./session";

const UPLOAD_URL =
  "http://localhost:8333/nexora-local/tenants/t1/branding/logo-1.png?X-Amz-Signature=abc";

function file(type: string, size: number) {
  return new File([new Uint8Array(size)], "logo", { type });
}

describe("checkLogoFile", () => {
  it("accepts PNG, JPEG and SVG up to 2 MB", () => {
    expect(checkLogoFile(file("image/png", 10))).toBeNull();
    expect(checkLogoFile(file("image/jpeg", LOGO_MAX_BYTES))).toBeNull();
    expect(checkLogoFile(file("image/svg+xml", 10))).toBeNull();
  });

  it("refuses other types, empty and too large files", () => {
    expect(checkLogoFile(file("image/gif", 10))).toMatch(/PNG, JPEG or SVG/);
    expect(checkLogoFile(file("image/png", 0))).toMatch(/empty/);
    expect(checkLogoFile(file("image/png", LOGO_MAX_BYTES + 1))).toMatch(/2 MB/);
  });
});

describe("uploadLogo", () => {
  it("asks for a link with type and size, then PUTs the file there without the login token", async () => {
    const backend = mockFetch({
      "POST /api/core/v1/tenant/logo-upload-url": () =>
        json({
          upload_url: UPLOAD_URL,
          object_key: "tenants/t1/branding/logo-1.png",
          expires_in: 900,
        }),
      "PUT http://localhost:8333/nexora-local/tenants/t1/branding/logo-1.png": () =>
        new Response(null, { status: 200 }),
    });
    setAccessToken("token");

    const key = await uploadLogo(file("image/png", 1234));

    expect(key).toBe("tenants/t1/branding/logo-1.png");
    const [ask] = backend.calls("POST /api/core/v1/tenant/logo-upload-url");
    expect(await ask.json()).toEqual({ content_type: "image/png", size_bytes: 1234 });
    const [put] = backend.calls("PUT /nexora-local/tenants/t1/branding/logo-1.png");
    expect(put.headers.get("content-type")).toBe("image/png");
    expect(put.headers.get("authorization")).toBeNull();
  });

  it("does not call the backend for a file that cannot be a logo", async () => {
    const backend = mockFetch({});

    await expect(uploadLogo(file("application/pdf", 10))).rejects.toThrow(/PNG, JPEG or SVG/);
    expect(backend.fetch).not.toHaveBeenCalled();
  });

  it("reports a failed upload", async () => {
    mockFetch({
      "POST /api/core/v1/tenant/logo-upload-url": () =>
        json({ upload_url: UPLOAD_URL, object_key: "k", expires_in: 900 }),
      "PUT http://localhost:8333/nexora-local/tenants/t1/branding/logo-1.png": () =>
        new Response("SignatureDoesNotMatch", { status: 403 }),
    });

    await expect(uploadLogo(file("image/png", 10))).rejects.toThrow(/upload failed/);
  });
});
