/** Knowledge (F03): add, review, watch the status, new version, roles. (Delete: knowledge-history.test.tsx) */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { REFRESH_EVERY_MS } from "@/lib/knowledge";
import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import KnowledgePage from "./page";

const LIST = "GET /api/core/v1/knowledge-sources";
const PDF = "application/pdf";
const UPLOAD = "http://localhost:8333/nexora-local/tenants/t1/sources/doc.pdf";

function source(overrides: Record<string, unknown> = {}) {
  return {
    id: "s1",
    type: "url",
    name: "Help centre",
    url: "https://www.acme.com/help",
    file_name: null,
    content_type: null,
    size_bytes: null,
    status: "pending",
    status_detail: null,
    version: 1,
    active_version: null,
    chunk_count: null,
    pages_total: null,
    pages_ready: null,
    pages_failed: null,
    created_by: { id: OWNER.id, name: OWNER.name },
    created_at: "2026-12-08T10:00:00Z",
    approved_by: null,
    approved_at: null,
    rejected_reason: null,
    last_ingested_at: null,
    ...overrides,
  };
}
const page = (items: unknown[]) => json({ page: 1, page_size: 20, total: items.length, items });

/** The tab counts ask the same address with page_size=1 (mockup tabs). */
const isCount = (request: Request) => new URL(request.url).searchParams.get("page_size") === "1";

/** Answers the tab counts with 0 and the list with each answer in turn (the last one stays). */
function pages(...answers: (() => Response)[]) {
  let next = 0;
  return (request: Request) =>
    isCount(request)
      ? json({ page: 1, page_size: 1, total: 0, items: [] })
      : answers[Math.min(next++, answers.length - 1)]();
}

/** The list's own calls, without the tab counts. */
const listCalls = (backend: { calls: (key: string) => Request[] }) =>
  backend.calls(LIST).filter((request) => !isCount(request));

afterEach(() => {
  vi.useRealTimers();
});

describe("Knowledge page", () => {
  it("adds a website in one line; the name comes from the address", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/knowledge-sources": () => json(source({ name: "acme.com/help" }), 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "Add website" }));
    await user.type(screen.getByLabelText("Website address"), "www.acme.com/help/");
    expect(screen.getByLabelText("Name in the list")).toHaveValue("acme.com/help");
    await user.click(screen.getByRole("button", { name: "Add website" }));

    expect(
      await screen.findByText('"acme.com/help" was added and is waiting for review.'),
    ).toBeInTheDocument();
    expect(await backend.calls("POST /api/core/v1/knowledge-sources")[0].json()).toEqual({
      type: "url",
      name: "acme.com/help",
      url: "https://www.acme.com/help/",
    });
    expect(screen.queryByLabelText("Website address")).not.toBeInTheDocument();
  });

  it("lets you choose the website's name for the list", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/knowledge-sources": () => json(source({ name: "Help centre" }), 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "Add website" }));
    await user.type(screen.getByLabelText("Website address"), "www.acme.com/help");
    const name = screen.getByLabelText("Name in the list");
    expect(name).toHaveValue("acme.com/help"); // filled in from the address
    await user.clear(name);
    await user.click(screen.getByRole("button", { name: "Add website" }));
    expect(screen.getByRole("button", { name: "Add website" })).toBeDisabled(); // a name is needed
    await user.type(name, "Help centre");
    await user.click(screen.getByRole("button", { name: "Add website" }));

    expect(
      await screen.findByText('"Help centre" was added and is waiting for review.'),
    ).toBeInTheDocument();
    expect((await backend.calls("POST /api/core/v1/knowledge-sources")[0].json()).name).toBe(
      "Help centre",
    );
  });

  it("← Back closes the website line without adding anything", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "Add website" }));
    await user.type(screen.getByLabelText("Website address"), "acme.com");
    await user.click(screen.getByRole("button", { name: "← Back" }));

    expect(screen.queryByLabelText("Website address")).not.toBeInTheDocument();
    expect(backend.keys()).not.toContain("POST /api/core/v1/knowledge-sources");
  });

  it("Upload documents opens the computer's file picker at once", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);
    const button = await screen.findByRole("button", { name: "Upload documents" });
    const picker = screen.getByLabelText<HTMLInputElement>("Choose documents");
    const opened = vi.spyOn(picker, "click");

    await user.click(button);

    expect(opened).toHaveBeenCalled();
    expect(picker).toHaveAttribute("multiple");
  });

  it("adds several documents: upload link, PUT to storage, then create, each named from its file", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/knowledge-sources/upload-url": () =>
        json({ upload_url: UPLOAD, object_key: "obj-1", expires_in: 900 }),
      [`PUT ${UPLOAD}`]: () => new Response(null, { status: 200 }),
      "POST /api/core/v1/knowledge-sources": async (request) =>
        json(source({ type: "file", name: (await request.json()).name }), 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);
    await screen.findByText("No sources here yet.");

    await user.upload(screen.getByLabelText("Choose documents"), [
      new File(["%PDF"], "Price list.pdf", { type: PDF }),
      new File(["%PDF"], "Returns.pdf", { type: PDF }),
    ]);
    const bar = within(screen.getByRole("region", { name: "Documents to add" }));
    expect(bar.getByLabelText("Name of Price list.pdf")).toHaveValue("Price list");
    expect(bar.getAllByText("Name")).toHaveLength(2); // a visible, editable name for each file
    await user.clear(bar.getByLabelText("Name of Returns.pdf"));
    await user.type(bar.getByLabelText("Name of Returns.pdf"), "Returns policy");
    await user.click(bar.getByRole("button", { name: "Add 2 documents" }));

    expect(
      await screen.findByText("2 documents were added and are waiting for review."),
    ).toBeInTheDocument();
    const created = backend.calls("POST /api/core/v1/knowledge-sources");
    expect(await created[0].json()).toEqual({
      type: "file",
      name: "Price list",
      object_key: "obj-1",
    });
    expect((await created[1].json()).name).toBe("Returns policy");
    expect(screen.queryByRole("region", { name: "Documents to add" })).not.toBeInTheDocument();
  });

  it("← Back after choosing files uploads nothing", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);
    await screen.findByText("No sources here yet.");

    await user.upload(
      screen.getByLabelText("Choose documents"),
      new File(["%PDF"], "Price list.pdf", { type: PDF }),
    );
    await user.click(screen.getByRole("button", { name: "← Back" }));

    expect(screen.queryByRole("region", { name: "Documents to add" })).not.toBeInTheDocument();
    expect(backend.keys()).not.toContain("POST /api/core/v1/knowledge-sources/upload-url");
  });

  it("refuses a file that is not a PDF or DOCX before uploading", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup({ applyAccept: false });
    renderWithProviders(<KnowledgePage />);
    await screen.findByText("No sources here yet.");

    await user.upload(
      screen.getByLabelText("Choose documents"),
      new File(["x"], "photo.png", { type: "image/png" }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Choose a PDF or Word (DOCX) document.");
    expect(screen.getByRole("button", { name: "Add document" })).toBeDisabled();
    expect(backend.keys()).not.toContain("POST /api/core/v1/knowledge-sources/upload-url");
  });

  it("shows the backend's message when the document is too large, and keeps it to retry", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      "POST /api/core/v1/knowledge-sources/upload-url": () =>
        apiError(400, "validation_error", { size_bytes: ["The file can be at most 25 MB."] }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);
    await screen.findByText("No sources here yet.");

    await user.upload(
      screen.getByLabelText("Choose documents"),
      new File(["%PDF"], "big.pdf", { type: PDF }),
    );
    await user.click(screen.getByRole("button", { name: "Add document" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("The file can be at most 25 MB.");
    expect(screen.getByRole("region", { name: "Documents to add" })).toBeInTheDocument();
  });

  it("approves a pending source", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source()]),
      "POST /api/core/v1/knowledge-sources/s1/approve": () => json(source({ status: "approved" })),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "Approve" }));

    expect(await screen.findByText(/was approved. Processing starts now./)).toBeInTheDocument();
    expect(backend.calls("POST /api/core/v1/knowledge-sources/s1/approve")).toHaveLength(1);
  });

  it("rejects only with a reason", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source()]),
      "POST /api/core/v1/knowledge-sources/s1/reject": () => json(source({ status: "rejected" })),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Reject" })).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/Reason/), "Out of date");
    await user.click(within(dialog).getByRole("button", { name: "Reject" }));

    await waitFor(() =>
      expect(backend.calls("POST /api/core/v1/knowledge-sources/s1/reject")).toHaveLength(1),
    );
    expect(await backend.calls("POST /api/core/v1/knowledge-sources/s1/reject")[0].json()).toEqual({
      reason: "Out of date",
    });
  });

  it("explains when someone else already approved it (409)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source()]),
      "POST /api/core/v1/knowledge-sources/s1/approve": () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "Approve" }));

    expect(await screen.findByText(/This source changed in the meantime/)).toBeInTheDocument();
  });

  it("refreshes by itself while a source is processing, and stops when it is ready", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: pages(
        () => page([source({ status: "approved" })]),
        () => page([source({ status: "ingesting" })]),
        () => page([source({ status: "ready", active_version: 1, chunk_count: 12 })]),
      ),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(row).toHaveTextContent("Queued");

    await act(() => vi.advanceTimersByTimeAsync(REFRESH_EVERY_MS));
    await waitFor(() => expect(row).toHaveTextContent("Processing"));
    await act(() => vi.advanceTimersByTimeAsync(REFRESH_EVERY_MS));
    await waitFor(() => expect(row).toHaveTextContent("Ready"));
    expect(within(row).getByText("12")).toBeInTheDocument(); // pieces

    await act(() => vi.advanceTimersByTimeAsync(REFRESH_EVERY_MS * 3));
    expect(listCalls(backend)).toHaveLength(3); // no more refreshing when nothing moves
  });
  it("shows page progress while partly ready, keeps refreshing, and stops when ready", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const doc = { type: "file", name: "Manual", url: null, file_name: "manual.pdf" };
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: pages(
        () =>
          page([
            source({
              ...doc,
              status: "partially_ready",
              active_version: 1,
              chunk_count: 30,
              pages_total: 25,
              pages_ready: 12,
              pages_failed: 0,
            }),
          ]),
        () =>
          page([
            source({
              ...doc,
              status: "partially_ready",
              active_version: 1,
              chunk_count: 50,
              pages_total: 25,
              pages_ready: 20,
              pages_failed: 2,
              status_detail: "Pages 7 and 9 have no readable text.",
            }),
          ]),
        () =>
          page([
            source({
              ...doc,
              status: "ready",
              active_version: 1,
              chunk_count: 58,
              pages_total: 25,
              pages_ready: 23,
              pages_failed: 2,
              status_detail: "Pages 7 and 9 have no readable text.",
            }),
          ]),
      ),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Manual" });
    expect(row).toHaveTextContent("Partly ready");
    expect(row).toHaveTextContent("12 of 25 pages ready");
    const bar = within(row).getByRole("progressbar", { name: "Pages of Manual ready" });
    expect(bar).toHaveAttribute("value", "12");
    expect(bar).toHaveAttribute("max", "25");
    expect(row).not.toHaveTextContent("could not be read");

    await act(() => vi.advanceTimersByTimeAsync(REFRESH_EVERY_MS));
    await waitFor(() => expect(row).toHaveTextContent("20 of 25 pages ready"));
    expect(row).toHaveTextContent(
      "2 pages could not be read: Pages 7 and 9 have no readable text.",
    );

    await act(() => vi.advanceTimersByTimeAsync(REFRESH_EVERY_MS));
    await waitFor(() => expect(row).toHaveTextContent("Ready"));
    expect(row).not.toHaveTextContent("Partly ready");
    expect(within(row).queryByRole("progressbar")).not.toBeInTheDocument();
    expect(row).toHaveTextContent("2 pages could not be read"); // still shown when ready
    expect(within(row).getByText("58")).toBeInTheDocument(); // pieces

    await act(() => vi.advanceTimersByTimeAsync(REFRESH_EVERY_MS * 3));
    expect(listCalls(backend)).toHaveLength(3); // no more refreshing once ready
  });

  it("shows no page line for a Word document (it has no pages)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          source({
            type: "file",
            name: "Policy",
            url: null,
            file_name: "policy.docx",
            status: "ready",
            active_version: 1,
            chunk_count: 8,
          }),
        ]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Policy" });
    expect(within(row).getByText("8")).toBeInTheDocument(); // pieces
    expect(row).not.toHaveTextContent(/pages? (ready|could not be read)/);
    expect(within(row).queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("offers a new version while partly ready (replace a wrong upload without waiting)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          source({
            type: "file",
            name: "FAQ",
            url: null,
            file_name: "faq.pdf",
            status: "partially_ready",
            active_version: 1,
            pages_total: 10,
            pages_ready: 1,
            pages_failed: 0,
          }),
          source({
            id: "s2",
            name: "Shop",
            status: "partially_ready",
            active_version: 1,
            pages_total: 40,
            pages_ready: 5,
            pages_failed: 0,
          }),
        ]),
    });
    renderWithProviders(<KnowledgePage />);

    const doc = await screen.findByRole("row", { name: "FAQ" });
    expect(within(doc).getByRole("button", { name: "Upload new version" })).toBeEnabled();
    expect(doc).toHaveTextContent("1 of 10 pages ready");
    const site = screen.getByRole("row", { name: "Shop" });
    expect(within(site).getByRole("button", { name: "Read website again" })).toBeEnabled();
    expect(site).toHaveTextContent("5 of 40 pages ready");
  });

  it("shows why processing failed, and that the old version still answers", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          source({
            status: "failed",
            version: 2,
            active_version: 1,
            status_detail: "The website could not be reached.",
          }),
        ]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(row).toHaveTextContent("The website could not be reached.");
    expect(row).toHaveTextContent("version 2 · version 1 still answers");
    // a website that failed can be read again in one click (decision 0015)
    expect(within(row).getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("reads a website again (new version, no file)", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ status: "ready", active_version: 1 })]),
      "POST /api/core/v1/knowledge-sources/s1/new-version": () =>
        json(source({ status: "pending", version: 2, active_version: 1 })),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "Read website again" }));
    await user.click(screen.getByRole("button", { name: "Read again" }));

    await waitFor(() =>
      expect(backend.calls("POST /api/core/v1/knowledge-sources/s1/new-version")).toHaveLength(1),
    );
    expect(
      await backend.calls("POST /api/core/v1/knowledge-sources/s1/new-version")[0].json(),
    ).toEqual({});
  });

  it("uploads a new version of a document", async () => {
    const doc = source({
      type: "file",
      name: "FAQ",
      url: null,
      file_name: "faq.pdf",
      status: "ready",
    });
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([doc]),
      "POST /api/core/v1/knowledge-sources/upload-url": () =>
        json({ upload_url: UPLOAD, object_key: "obj-2", expires_in: 900 }),
      [`PUT ${UPLOAD}`]: () => new Response(null, { status: 200 }),
      "POST /api/core/v1/knowledge-sources/s1/new-version": () =>
        json({ ...doc, status: "pending", version: 2 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await screen.findByRole("row", { name: "FAQ" });
    await user.upload(
      screen.getByLabelText("New version of FAQ"),
      new File(["%PDF"], "faq.pdf", { type: PDF }),
    );

    expect(await screen.findByText(/New version 2 of "FAQ" is waiting for review/)).toBeVisible();
    expect(
      await backend.calls("POST /api/core/v1/knowledge-sources/s1/new-version")[0].json(),
    ).toEqual({ object_key: "obj-2" });
  });

  it("filters by status", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await screen.findByText("No sources here yet.");
    const tabs = within(screen.getByRole("group", { name: "Status" }));
    await user.click(tabs.getByRole("button", { name: /Waiting for approval/ }));

    await waitFor(() =>
      expect(new URL(listCalls(backend).at(-1)!.url).searchParams.get("status")).toBe("pending"),
    );
    expect(tabs.getByRole("button", { name: /Waiting for approval/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("shows the tab counts as in the mockup", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: (request) => {
        const query = new URL(request.url).searchParams;
        if (query.get("page_size") !== "1") return page([]);
        const totals: Record<string, number> = { "": 4, pending: 1, failed: 2 };
        return json({ page: 1, page_size: 1, total: totals[query.get("status") ?? ""], items: [] });
      },
    });
    renderWithProviders(<KnowledgePage />);

    const tabs = within(await screen.findByRole("group", { name: "Status" }));
    expect(await tabs.findByRole("button", { name: "All sources · 4" })).toBeInTheDocument();
    expect(
      await tabs.findByRole("button", { name: "Waiting for approval · 1" }),
    ).toBeInTheDocument();
    expect(await tabs.findByRole("button", { name: "Failed · 2" })).toBeInTheDocument();
  });

  it("searches sources by name, address or file (backend decision 0038)", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await screen.findByText("No sources here yet.");
    await user.type(screen.getByRole("searchbox", { name: "Search sources" }), "price");

    await waitFor(() =>
      expect(new URL(listCalls(backend).at(-1)!.url).searchParams.get("search")).toBe("price"),
    );
    expect(await screen.findByText('No sources match "price".')).toBeInTheDocument();
  });

  it("lets a knowledge editor add and edit, but not approve", async () => {
    mockFetch({ ...sessionAs("knowledge_editor"), [LIST]: () => page([source()]) });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(within(row).queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add website" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload documents" })).toBeInTheDocument();
  });

  it("is not open to old viewer accounts (decision 0011)", async () => {
    const backend = mockFetch({ ...sessionAs("viewer"), [LIST]: () => page([source()]) });
    renderWithProviders(<KnowledgePage />);

    expect(
      await screen.findByText("Your role has no access to knowledge sources."),
    ).toBeInTheDocument();
    expect(backend.calls(LIST)).toHaveLength(0);
  });

  it("puts Delete and the other actions in the row's menu (decision 0011)", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([source()]) });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(screen.getByRole("columnheader", { name: "Status" })).toBeInTheDocument();
    expect(within(row).getByText("Help centre")).toBeInTheDocument();
    const menu = within(row).getByRole("group", { name: "Actions for Help centre" });
    expect(
      within(menu)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Preview", "History", "Edit", "Delete"]);
    expect(within(row).getByLabelText("More actions for Help centre")).toBeInTheDocument();
  });

  it("opens the preview window from the list", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source()]),
      "GET /api/core/v1/knowledge-sources/s1/preview": () =>
        json({
          type: "url",
          file_url: null,
          file_name: null,
          content_type: null,
          size_bytes: null,
          expires_at: null,
          website_url: "https://www.acme.com/help",
          question: null,
          answer: null,
        }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "Preview" }));

    const dialog = await screen.findByRole("dialog", { name: "Help centre" });
    expect(await within(dialog).findByText(/read by the chatbot/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("is not available to the agent role", async () => {
    const backend = mockFetch(sessionAs("agent"));
    renderWithProviders(<KnowledgePage />);

    expect(
      await screen.findByText("Your role has no access to knowledge sources."),
    ).toBeInTheDocument();
    expect(backend.keys()).not.toContain(LIST);
  });

  it("shows learned answers without edit actions", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          source({ type: "learned_answer", name: "Opening hours", url: null, status: "ready" }),
        ]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Opening hours" });
    expect(row).toHaveTextContent("Learned answer");
    expect(within(row).queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(
      within(row).queryByRole("button", { name: /new version|again/i }),
    ).not.toBeInTheDocument();
  });
});
