import { describe, expect, it } from "vitest";

import { json, mockFetch } from "@/test/fetch-mock";

import type { KnowledgeSource } from "./api";
import {
  canHaveNewVersion,
  checkDocumentFile,
  documentType,
  isMoving,
  pageProgress,
  pagesText,
  uploadDocument,
} from "./knowledge";

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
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
    expect(checkDocumentFile(file("a.txt", "text/plain"))).toMatch(/PDF, Word, Excel or CSV/);
    expect(checkDocumentFile(file("a.gif", "image/gif"))).toMatch(/PDF, Word, Excel or CSV/);
    expect(checkDocumentFile(file("a.pdf", PDF, 0))).toMatch(/empty/);
  });

  it("accepts tables and pictures (decision 0041), pictures up to 10 MB", () => {
    expect(checkDocumentFile(file("a.xlsx", XLSX))).toBeNull();
    expect(checkDocumentFile(file("a.csv", "text/csv"))).toBeNull();
    expect(checkDocumentFile(file("menu.png", "image/png"))).toBeNull();
    expect(checkDocumentFile(file("shop.jpg", "image/jpeg"))).toBeNull();
    expect(checkDocumentFile(file("big.png", "image/png", 11 * 1024 * 1024))).toMatch(/10 MB/);
    expect(checkDocumentFile(file("big.xlsx", XLSX, 11 * 1024 * 1024))).toBeNull();
  });
});

describe("documentType", () => {
  it("knows a CSV by its name when the browser gives another type", () => {
    expect(documentType(file("prices.csv", ""))).toBe("text/csv");
    expect(documentType(file("prices.CSV", "application/vnd.ms-excel"))).toBe("text/csv");
    expect(documentType(file("Shop.JPEG", ""))).toBe("image/jpeg");
    expect(documentType(file("notes.txt", "text/plain"))).toBeNull();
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

  it("sends a Windows CSV as text/csv, to the backend and to storage", async () => {
    const backend = mockFetch({
      "POST /api/core/v1/knowledge-sources/upload-url": () =>
        json({ upload_url: `${UPLOAD}?X-Amz-Signature=abc`, object_key: "k2", expires_in: 900 }),
      [`PUT ${UPLOAD}`]: () => new Response(null, { status: 200 }),
    });

    await uploadDocument(file("prices.csv", "application/vnd.ms-excel", 10));

    const [ask] = backend.calls("POST /api/core/v1/knowledge-sources/upload-url");
    expect((await ask.json()).content_type).toBe("text/csv");
    const [put] = backend.calls("PUT /nexora-local/tenants/t1/sources/doc-1.pdf");
    expect(put.headers.get("content-type")).toBe("text/csv");
  });

  it("does not call the backend for a wrong file type", async () => {
    const backend = mockFetch({});
    await expect(uploadDocument(file("a.gif", "image/gif"))).rejects.toThrow(/PDF, Word/);
    expect(backend.fetch).not.toHaveBeenCalled();
  });
});

describe("source states", () => {
  const source = (status: KnowledgeSource["status"], type: KnowledgeSource["type"] = "url") =>
    ({ status, type }) as KnowledgeSource;

  it("knows which statuses are still moving (the list then refreshes itself)", () => {
    expect(
      ["approved", "ingesting", "partially_ready", "deleting"].every((s) =>
        isMoving(source(s as never)),
      ),
    ).toBe(true);
    expect(
      ["pending", "ready", "failed", "rejected"].some((s) => isMoving(source(s as never))),
    ).toBe(false);
  });

  it("allows a new version once something is searchable or finished, and never for learned answers", () => {
    expect(canHaveNewVersion(source("ready"))).toBe(true);
    expect(canHaveNewVersion(source("failed", "file"))).toBe(true);
    expect(canHaveNewVersion(source("partially_ready", "file"))).toBe(true);
    expect(canHaveNewVersion(source("ingesting"))).toBe(false);
    expect(canHaveNewVersion(source("pending"))).toBe(false);
    expect(canHaveNewVersion(source("ready", "learned_answer"))).toBe(false);
  });

  it("gives page progress only when the source has pages", () => {
    const counted = (total: number | null, ready: number | null, failed: number | null) =>
      ({ pages_total: total, pages_ready: ready, pages_failed: failed }) as KnowledgeSource;
    expect(pageProgress(counted(25, 12, 2))).toEqual({ ready: 12, total: 25, failed: 2 });
    expect(pageProgress(counted(25, 12, null))).toEqual({ ready: 12, total: 25, failed: 0 });
    expect(pageProgress(counted(null, null, null))).toBeNull(); // DOCX, learned answer, not yet reported
    expect(pageProgress(counted(0, 0, 0))).toBeNull();
  });

  it("says page or pages", () => {
    expect(pagesText(1)).toBe("1 page");
    expect(pagesText(0)).toBe("0 pages");
    expect(pagesText(25)).toBe("25 pages");
  });
});
