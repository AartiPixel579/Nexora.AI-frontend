/**
 * "Preview" of a knowledge source: which viewer shows which file, and small readers for text
 * files. Files are only shown on screen; types a browser cannot show get a download button.
 */
import { api } from "./api";
import { unwrap } from "./errors";

export type Viewer = "pdf" | "docx" | "xlsx" | "csv" | "json" | "text" | "image" | "download";

/** Bigger files are not drawn in the browser (they would freeze the tab): download instead */
export const MAX_VIEW_BYTES = 25 * 1024 * 1024;
/** Tables (CSV, Excel) show at most this many rows and columns */
export const MAX_ROWS = 500;
export const MAX_COLUMNS = 50;

const BY_TYPE: Record<string, Viewer> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "text/csv": "csv",
  "application/csv": "csv",
  "application/json": "json",
  "text/plain": "text",
  "text/markdown": "text",
  "text/html": "text", // shown as text, never as a live page
  "application/xml": "text",
  "text/xml": "text",
  "image/png": "image",
  "image/jpeg": "image",
  "image/gif": "image",
  "image/webp": "image",
};

const BY_EXTENSION: Record<string, Viewer> = {
  pdf: "pdf",
  docx: "docx",
  xlsx: "xlsx",
  csv: "csv",
  json: "json",
  txt: "text",
  md: "text",
  log: "text",
  html: "text",
  htm: "text",
  xml: "text",
  png: "image",
  jpg: "image",
  jpeg: "image",
  gif: "image",
  webp: "image",
};

/** The viewer for a file, from its type (or its name when the type is vague) and size. */
export function viewerFor(
  contentType: string | null,
  fileName: string | null,
  sizeBytes: number | null = null,
): Viewer {
  if (sizeBytes !== null && sizeBytes > MAX_VIEW_BYTES) return "download";
  const type = (contentType ?? "").split(";")[0].trim().toLowerCase();
  if (BY_TYPE[type]) return BY_TYPE[type];
  const extension = (fileName ?? "").split(".").pop()?.toLowerCase() ?? "";
  return BY_EXTENSION[extension] ?? "download";
}

/** A small CSV reader: commas or semicolons, quoted cells with "" inside. Max MAX_ROWS rows. */
export function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const separator =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length && rows.length < MAX_ROWS; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row.slice(0, MAX_COLUMNS));
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  if ((cell || row.length) && rows.length < MAX_ROWS) {
    row.push(cell);
    rows.push(row.slice(0, MAX_COLUMNS));
  }
  return rows;
}

/** JSON neatly indented; the text as it is when it is not valid JSON. */
export function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** What a source contains; `version` shows an older version (default: the newest). */
export async function loadPreview(id: string, version?: number) {
  return unwrap(
    await api.GET("/v1/knowledge-sources/{id}/preview", {
      params: { path: { id }, query: version === undefined ? {} : { version } },
    }),
  );
}
