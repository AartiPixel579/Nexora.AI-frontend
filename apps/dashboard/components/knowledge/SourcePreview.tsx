"use client";

/**
 * "Preview" window of a knowledge source: see what it contains, without leaving the dashboard.
 *
 * - document: drawn on screen (PDF, Word, Excel, CSV, JSON, text, images), no download button;
 *   other file types (or very big files) can be downloaded
 * - website: its address, opens in a new tab
 * - learned answer: its question and answer
 */
import { useEffect, useId, useRef, useState } from "react";

import type { KnowledgeSource, SourcePreview as Preview } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import {
  MAX_COLUMNS,
  MAX_ROWS,
  type Viewer,
  loadPreview,
  parseCsv,
  prettyJson,
  viewerFor,
} from "@/lib/preview";

import { Button, FormMessage, Spinner } from "../ui";

export function SourcePreview({
  source,
  version,
  onClose,
}: {
  source: Pick<KnowledgeSource, "id" | "name">;
  /** An older version (from the History); the newest when left out */
  version?: number;
  onClose: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let active = true;
    loadPreview(source.id, version).then(
      (body) => active && setPreview(body),
      (caught: unknown) => active && setError(errorMessage(caught)),
    );
    return () => {
      active = false;
    };
  }, [source.id, version]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col gap-4 rounded-lg bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-lg font-semibold break-all">
            {source.name}
            {version !== undefined ? ` · version ${version}` : ""}
          </h2>
          <Button ref={closeRef} variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          {error ? <FormMessage kind="error">{error}</FormMessage> : null}
          {!preview && !error ? <Spinner /> : null}
          {preview ? (
            <PreviewBody preview={preview} sourceId={source.id} version={version} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PreviewBody({
  preview,
  sourceId,
  version,
}: {
  preview: Preview;
  sourceId: string;
  version?: number;
}) {
  if (preview.type === "url" && preview.website_url) {
    return (
      <p className="text-sm">
        This website is read by the chatbot:{" "}
        <a
          href={preview.website_url}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-indigo-700 underline"
        >
          {preview.website_url}
        </a>
      </p>
    );
  }
  if (preview.type === "learned_answer") {
    return (
      <dl className="flex flex-col gap-3 text-sm">
        <div>
          <dt className="font-medium">Question</dt>
          <dd className="whitespace-pre-wrap text-slate-700">{preview.question}</dd>
        </div>
        <div>
          <dt className="font-medium">Answer</dt>
          <dd className="whitespace-pre-wrap text-slate-700">{preview.answer}</dd>
        </div>
      </dl>
    );
  }
  if (preview.type === "file" && preview.file_url) {
    return (
      <FileView
        sourceId={sourceId}
        version={version}
        url={preview.file_url}
        name={preview.file_name}
        viewer={viewerFor(preview.content_type, preview.file_name, preview.size_bytes)}
        size={preview.size_bytes}
      />
    );
  }
  return <p className="text-sm text-slate-600">Nothing to show for this source.</p>;
}

type Loaded =
  | { kind: "blob"; url: string }
  | { kind: "text"; text: string }
  | { kind: "rows"; rows: string[][] }
  | { kind: "sheets"; sheets: { name: string; rows: string[][] }[] }
  | { kind: "drawn" };

function FileView({
  sourceId,
  version,
  url,
  name,
  viewer,
  size,
}: {
  sourceId: string;
  version?: number;
  url: string;
  name: string | null;
  viewer: Viewer;
  size: number | null;
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const docxRef = useRef<HTMLDivElement>(null);

  /** A fresh 5-minute link at the moment of the click (the window may have been open long). */
  async function download(id: string) {
    setDownloading(true);
    setDownloadError(null);
    try {
      const fresh = await loadPreview(id, version);
      if (fresh.file_url) window.location.assign(fresh.file_url); // the storage sends it as a download
    } catch (caught) {
      setDownloadError(errorMessage(caught));
    } finally {
      setDownloading(false);
    }
  }

  useEffect(() => {
    if (viewer === "download") return;
    let active = true;
    let objectUrl: string | null = null;
    (async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`file ${response.status}`);
      if (viewer === "pdf" || viewer === "image") {
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(
          viewer === "pdf" ? new Blob([blob], { type: "application/pdf" }) : blob,
        );
        if (active) setLoaded({ kind: "blob", url: objectUrl });
      } else if (viewer === "docx") {
        const blob = await response.blob();
        const { renderAsync } = await import("docx-preview");
        if (!active || !docxRef.current) return;
        await renderAsync(blob, docxRef.current, undefined, { inWrapper: true });
        if (active) setLoaded({ kind: "drawn" });
      } else if (viewer === "xlsx") {
        const sheets = await readSheets(await response.arrayBuffer());
        if (active) setLoaded({ kind: "sheets", sheets });
      } else {
        const text = await response.text();
        if (!active) return;
        if (viewer === "csv") setLoaded({ kind: "rows", rows: parseCsv(text) });
        else if (viewer === "json") setLoaded({ kind: "text", text: prettyJson(text) });
        else setLoaded({ kind: "text", text });
      }
    })().catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, viewer]);

  if (viewer === "download" || failed) {
    return (
      <div className="flex flex-col items-start gap-3 text-sm">
        <p className="text-slate-700">
          {failed
            ? "This file could not be shown here."
            : "This file type cannot be shown in the browser."}{" "}
          You can download it to open it on your computer.
        </p>
        <Button onClick={() => void download(sourceId)} disabled={downloading}>
          {downloading ? "Preparing…" : `Download ${name ?? "file"}`}
          {size ? ` (${formatBytes(size)})` : ""}
        </Button>
        {downloadError ? <FormMessage kind="error">{downloadError}</FormMessage> : null}
      </div>
    );
  }

  return (
    <>
      {!loaded ? <Spinner /> : null}
      {viewer === "docx" ? (
        <div ref={docxRef} aria-label="Document" className="docx-preview" />
      ) : null}
      {loaded?.kind === "blob" && viewer === "pdf" ? (
        <iframe
          title="Document"
          src={`${loaded.url}#toolbar=0&navpanes=0`}
          className="h-[70vh] w-full rounded border border-slate-200"
        />
      ) : null}
      {loaded?.kind === "blob" && viewer === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local blob, not an optimisable URL
        <img src={loaded.url} alt={name ?? "Image"} className="max-w-full" />
      ) : null}
      {loaded?.kind === "text" ? (
        <pre aria-label="File text" className="text-xs whitespace-pre-wrap">
          {loaded.text}
        </pre>
      ) : null}
      {loaded?.kind === "rows" ? <Table rows={loaded.rows} /> : null}
      {loaded?.kind === "sheets" ? <Sheets sheets={loaded.sheets} /> : null}
    </>
  );
}

async function readSheets(data: ArrayBuffer): Promise<{ name: string; rows: string[][] }[]> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(data);
  return workbook.worksheets.map((sheet) => {
    const rows: string[][] = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      if (rows.length >= MAX_ROWS) return;
      const cells: string[] = [];
      const count = Math.min(row.cellCount, MAX_COLUMNS);
      for (let column = 1; column <= count; column++) cells.push(row.getCell(column).text);
      rows.push(cells);
    });
    return { name: sheet.name, rows };
  });
}

function Sheets({ sheets }: { sheets: { name: string; rows: string[][] }[] }) {
  const [current, setCurrent] = useState(0);
  if (sheets.length === 0)
    return <p className="text-sm text-slate-600">This file has no sheets.</p>;
  return (
    <div className="flex flex-col gap-2">
      {sheets.length > 1 ? (
        <div role="tablist" className="flex flex-wrap gap-1">
          {sheets.map((sheet, index) => (
            <button
              key={sheet.name}
              type="button"
              role="tab"
              aria-selected={index === current}
              onClick={() => setCurrent(index)}
              className={`rounded px-3 py-1 text-sm ${
                index === current ? "bg-indigo-600 text-white" : "bg-slate-100"
              }`}
            >
              {sheet.name}
            </button>
          ))}
        </div>
      ) : null}
      <Table rows={sheets[current].rows} />
    </div>
  );
}

function Table({ rows }: { rows: string[][] }) {
  if (rows.length === 0) return <p className="text-sm text-slate-600">This file is empty.</p>;
  const [head, ...body] = rows;
  return (
    <div className="flex flex-col gap-1">
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr>
            {head.map((cell, index) => (
              <th key={index} className="border border-slate-200 bg-slate-50 px-2 py-1 text-left">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) => (
                <td key={index} className="border border-slate-200 px-2 py-1 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length >= MAX_ROWS ? (
        <p className="text-xs text-slate-500">Only the first {MAX_ROWS} rows are shown.</p>
      ) : null}
    </div>
  );
}
