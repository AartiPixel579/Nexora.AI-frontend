/** Preview window: documents shown on screen, other types downloadable, websites, answers. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { KnowledgeSource } from "@/lib/api";
import { json, mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import { SourcePreview } from "./SourcePreview";

const renderDocx = vi.fn(async (_blob: Blob, container: HTMLElement) => {
  container.innerHTML = "<p>Tree permit rules</p>";
});
vi.mock("docx-preview", () => ({ renderAsync: renderDocx }));

// A tiny stand-in for ExcelJS: two sheets, rows as arrays of cell texts
const SHEETS: Record<string, string[][]> = {
  Fees: [
    ["Permit", "Fee"],
    ["Single lot", "$25"],
  ],
  Contacts: [["Office"], ["Planning"]],
};
vi.mock("exceljs", () => ({
  default: {
    Workbook: class {
      worksheets = Object.entries(SHEETS).map(([name, rows]) => ({
        name,
        eachRow: (_options: unknown, visit: (row: unknown) => void) =>
          rows.forEach((cells) =>
            visit({
              cellCount: cells.length,
              getCell: (column: number) => ({ text: cells[column - 1] }),
            }),
          ),
      }));
      xlsx = { load: async () => undefined };
    },
  },
}));

const FILE_URL = "http://localhost:8333/nexora-local/tenants/t1/uploads/u1/file";
const PREVIEW = "GET /api/core/v1/knowledge-sources/s1/preview";
const SOURCE = { id: "s1", name: "Tree permit" } as KnowledgeSource;

function filePreview(contentType: string, fileName: string, size = 1000) {
  return json({
    type: "file",
    file_url: FILE_URL,
    file_name: fileName,
    content_type: contentType,
    size_bytes: size,
    expires_at: "2026-12-18T10:05:00Z",
    website_url: null,
    question: null,
    answer: null,
  });
}

function show(onClose = () => {}) {
  return renderWithProviders(<SourcePreview source={SOURCE} onClose={onClose} />);
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:preview-1");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => renderDocx.mockClear());

describe("Source preview", () => {
  it("shows a PDF on screen without the download toolbar", async () => {
    mockFetch({
      ...sessionAs("viewer"),
      [PREVIEW]: () => filePreview("application/pdf", "permit.pdf"),
      [`GET ${FILE_URL}`]: () => new Response("%PDF-1.7"),
    });
    show();

    const frame = await screen.findByTitle("Document");
    expect(frame).toHaveAttribute("src", "blob:preview-1#toolbar=0&navpanes=0");
    expect(screen.queryByRole("button", { name: /Download/ })).not.toBeInTheDocument();
  });

  it("draws a Word document on screen", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: () =>
        filePreview(
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "faq.docx",
        ),
      [`GET ${FILE_URL}`]: () => new Response("PK..."),
    });
    show();

    expect(await screen.findByText("Tree permit rules")).toBeInTheDocument();
    expect(renderDocx).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /Download/ })).not.toBeInTheDocument();
  });

  it("shows an Excel file's sheets as tables", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: () =>
        filePreview("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "f.xlsx"),
      [`GET ${FILE_URL}`]: () => new Response("PK..."),
    });
    const user = userEvent.setup();
    show();

    expect(await screen.findByRole("cell", { name: "$25" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Contacts" }));
    expect(screen.getByRole("cell", { name: "Planning" })).toBeInTheDocument();
  });

  it("shows a CSV file as a table", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: () => filePreview("text/csv", "prices.csv"),
      [`GET ${FILE_URL}`]: () => new Response("item,fee\nSingle lot,$25\n"),
    });
    show();

    const table = await screen.findByRole("table");
    expect(within(table).getByRole("columnheader", { name: "fee" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "$25" })).toBeInTheDocument();
  });

  it("shows JSON indented and text as it is", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: () => filePreview("application/json", "data.json"),
      [`GET ${FILE_URL}`]: () => new Response('{"open":"9-6"}'),
    });
    show();

    expect(await screen.findByLabelText("File text")).toHaveTextContent('"open": "9-6"');
  });

  it("offers a download for a type the browser cannot show, with a fresh link", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const fresh = "http://localhost:8333/nexora-local/fresh-link";
    const backend = mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: [
        () => filePreview("application/zip", "backup.zip", 2048),
        async () => {
          const body = await filePreview("application/zip", "backup.zip", 2048).json();
          return json({ ...body, file_url: fresh });
        },
      ],
    });
    const user = userEvent.setup();
    show();

    await user.click(await screen.findByRole("button", { name: "Download backup.zip (2 KB)" }));

    await waitFor(() => expect(assign).toHaveBeenCalledWith(fresh)); // asked again at the click
    expect(backend.calls(PREVIEW)).toHaveLength(2);
    expect(backend.calls(`GET ${FILE_URL}`)).toHaveLength(0); // never fetched to draw it
    vi.unstubAllGlobals();
  });

  it("offers a download when the file cannot be read", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: () => filePreview("text/plain", "notes.txt"),
      [`GET ${FILE_URL}`]: () => new Response("expired", { status: 403 }),
    });
    show();

    expect(await screen.findByText(/could not be shown here/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download notes.txt/ })).toBeInTheDocument();
  });

  it("shows a website's address as a link", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: () =>
        json({
          type: "url",
          file_url: null,
          file_name: null,
          content_type: null,
          size_bytes: null,
          expires_at: null,
          website_url: "https://www.edisonnj.org/",
          question: null,
          answer: null,
        }),
    });
    show();

    const link = await screen.findByRole("link", { name: "https://www.edisonnj.org/" });
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("shows a learned answer's question and answer", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [PREVIEW]: () =>
        json({
          type: "learned_answer",
          file_url: null,
          file_name: null,
          content_type: null,
          size_bytes: null,
          expires_at: null,
          website_url: null,
          question: "When are you open?",
          answer: "Mon-Fri, 9 to 6.",
        }),
    });
    show();

    expect(await screen.findByText("When are you open?")).toBeInTheDocument();
    expect(screen.getByText("Mon-Fri, 9 to 6.")).toBeInTheDocument();
  });

  it("closes with the Close button or Escape", async () => {
    mockFetch({ ...sessionAs("owner"), [PREVIEW]: () => filePreview("application/zip", "a.zip") });
    const onClose = vi.fn();
    const user = userEvent.setup();
    show(onClose);

    await user.click(await screen.findByRole("button", { name: "Close" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
  });
});
