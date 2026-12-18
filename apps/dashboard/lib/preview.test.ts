import { describe, expect, it } from "vitest";

import { MAX_VIEW_BYTES, parseCsv, prettyJson, viewerFor } from "./preview";

describe("which viewer shows which file", () => {
  it.each([
    ["application/pdf", "a.pdf", "pdf"],
    ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "a.docx", "docx"],
    ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "a.xlsx", "xlsx"],
    ["text/csv; charset=utf-8", "a.csv", "csv"],
    ["application/json", "a.json", "json"],
    ["text/plain", "a.txt", "text"],
    ["text/html", "page.html", "text"], // never a live page
    ["image/png", "logo.png", "image"],
  ])("%s -> %s", (type, name, viewer) => {
    expect(viewerFor(type, name)).toBe(viewer);
  });

  it("uses the file name when the type is vague", () => {
    expect(viewerFor("application/octet-stream", "prices.XLSX")).toBe("xlsx");
    expect(viewerFor(null, "notes.md")).toBe("text");
  });

  it("offers a download for unknown types and very big files", () => {
    expect(viewerFor("application/zip", "backup.zip")).toBe("download");
    expect(viewerFor(null, "mystery")).toBe("download");
    expect(viewerFor("application/pdf", "huge.pdf", MAX_VIEW_BYTES + 1)).toBe("download");
  });
});

describe("reading CSV", () => {
  it("reads commas, quotes and line breaks", () => {
    expect(parseCsv('name,price\n"Tree, oak","$25"\r\nBush,"say ""hi"""\n')).toEqual([
      ["name", "price"],
      ["Tree, oak", "$25"],
      ["Bush", 'say "hi"'],
    ]);
  });

  it("reads semicolons too (European Excel exports)", () => {
    expect(parseCsv("a;b\n1;2")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

describe("JSON", () => {
  it("is indented, or shown as it is when broken", () => {
    expect(prettyJson('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(prettyJson("{oops")).toBe("{oops");
  });
});
