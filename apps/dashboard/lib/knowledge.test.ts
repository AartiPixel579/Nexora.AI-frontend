import { describe, expect, it } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";

import type { KnowledgeSource } from "./api";
import { canHaveNewVersion, checkDocumentFile, isMoving, uploadDocument } from "./knowledge";

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const UPLOAD = "http://localhost:8333/nexora-local/tenants/t1/sources/doc-1.pdf";

function file(name: string, type: string, size = 100) {
  return new File([new Uint8Array(size)], name, { type });
}

describe("checkDocumentFile", () => {
  it("accepts PDF and DOCX, leaves the size limit to the backend", () => {
    expect(checkDocumentFile(file("a.pdf", PDF))).toBeNull();
    expect(checkDocumentFile(file("a.docx", DOCX))).toBeNull();
    expect(checkDocumentFile(file("big.pdf", PDF, 30 * 1024 * 1024))).toBeNull();
  });

  it("refuses other types and empty files", () => {
    expect(checkDocumentFile(file("a.txt", "text/plain"))).toMatch(/PDF or Word/);
    expect(checkDocumentFile(file("a.pdf", PDF, 0))).toMatch(/empty/);
  });
});

describe("uploadDocument", () => {
  it("asks for a link with name, type and size, then PUTs the file there", async () => {
    const backend = mockFetch({
      "POST /api/core/v1/knowledge-sources/upload-url": () =>
        json({ upload_url: `${UPLOAD}?X-Amz-Signature=abc`, object_key: "k1", expires_in: 900 }),
      [`PUT ${UPLOAD}`]: () => new Response(null, { status: 200 }),
    });

    expect(await uploadDocument(file("faq.pdf", PDF, 1234))).toBe("k1");
    expect(await backend.calls("POST /api/core/v1/knowledge-sources/upload-url")[0].json()).toEqual(
      { file_name: "faq.pdf", content_type: PDF, size_bytes: 1234 },
    );
    const [put] = backend.calls("PUT /nexora-local/tenants/t1/sources/doc-1.pdf");
    expect(put.headers.get("authorization")).toBeNull();
  });

  it("does not call the backend for a wrong file type", async () => {
    const backend = mockFetch({});
    await expect(uploadDocument(file("a.png", "image/png"))).rejects.toThrow(/PDF or Word/);
    expect(backend.fetch).not.toHaveBeenCalled();
  });
});

describe("source states", () => {
  const source = (status: KnowledgeSource["status"], type: KnowledgeSource["type"] = "url") =>
    ({ status, type }) as KnowledgeSource;

  it("knows which statuses are still moving (the list then refreshes itself)", () => {
    expect(["approved", "ingesting", "deleting"].every((s) => isMoving(source(s as never)))).toBe(
      true,
    );
    expect(
      ["pending", "ready", "failed", "rejected"].some((s) => isMoving(source(s as never))),
    ).toBe(false);
  });

  it("allows a new version only when finished, and never for learned answers", () => {
    expect(canHaveNewVersion(source("ready"))).toBe(true);
    expect(canHaveNewVersion(source("failed", "file"))).toBe(true);
    expect(canHaveNewVersion(source("pending"))).toBe(false);
    expect(canHaveNewVersion(source("ready", "learned_answer"))).toBe(false);
  });
});
