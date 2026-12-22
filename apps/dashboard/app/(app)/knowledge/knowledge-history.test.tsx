/** Knowledge: who added and approved each version (with their role then), history, restore. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { acknowledgementText, actorText, sourceAcknowledgement } from "@/lib/knowledge";
import type { KnowledgeSource } from "@/lib/api";
import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import KnowledgePage from "./page";

const LIST = "GET /api/core/v1/knowledge-sources";
const VERSIONS = "GET /api/core/v1/knowledge-sources/s1/versions";
const RESTORE_1 = "POST /api/core/v1/knowledge-sources/s1/versions/1/restore";
const PREVIEW = "GET /api/core/v1/knowledge-sources/s1/preview";

const EDITOR = { id: "e1", name: "Ravi", role: "knowledge_editor" as const };
const BOSS = { id: OWNER.id, name: "Asha", role: "owner" as const };

function source(overrides: Record<string, unknown> = {}) {
  return {
    id: "s1",
    type: "url",
    name: "Help centre",
    url: "https://www.acme.com/help",
    file_name: null,
    content_type: null,
    size_bytes: null,
    status: "ready",
    status_detail: null,
    version: 2,
    active_version: 2,
    chunk_count: 12,
    pages_total: null,
    pages_ready: null,
    pages_failed: null,
    created_by: { id: EDITOR.id, name: EDITOR.name },
    created_at: "2026-12-08T10:00:00Z",
    approved_by: { id: BOSS.id, name: BOSS.name },
    approved_at: "2026-12-22T06:10:00Z",
    rejected_reason: null,
    last_ingested_at: null,
    version_added_by: BOSS,
    version_added_at: "2026-12-22T06:02:00Z",
    version_review: "approved",
    version_reviewed_by: BOSS,
    version_reviewed_at: "2026-12-22T06:10:00Z",
    ...overrides,
  };
}

function version(overrides: Record<string, unknown> = {}) {
  return {
    version: 1,
    is_newest: false,
    is_active: false,
    restored_from: null,
    url: "https://www.acme.com/old-help",
    file_name: null,
    content_type: null,
    size_bytes: null,
    added_by: EDITOR,
    added_at: "2026-12-08T10:00:00Z",
    review: "approved",
    reviewed_by: { id: "a1", name: "Meera", role: "admin" },
    reviewed_at: "2026-12-08T11:00:00Z",
    rejected_reason: null,
    ...overrides,
  };
}

const page = (items: unknown[]) => json({ page: 1, page_size: 20, total: items.length, items });
const HISTORY = () =>
  page([
    version({
      version: 2,
      is_newest: true,
      is_active: true,
      url: "https://www.acme.com/help",
      added_by: BOSS,
      reviewed_by: BOSS,
    }),
    version(),
  ]);

describe("acknowledgement text", () => {
  it("shows the name with the role they had then", () => {
    expect(actorText(EDITOR)).toBe("Ravi (Knowledge editor)");
    expect(actorText({ id: null, name: "API key", role: null })).toBe("API key");
    expect(actorText(null)).toBeNull();
  });

  it("names who added and who approved or rejected, with dates", () => {
    const text = acknowledgementText({
      added_by: EDITOR,
      added_at: "2026-12-22T06:02:00Z",
      review: "rejected",
      reviewed_by: { id: "a1", name: "Meera", role: "admin" },
      reviewed_at: "2026-12-22T06:10:00Z",
    });
    expect(text).toMatch(
      /^Added .+ by Ravi \(Knowledge editor\) · Rejected .+ by Meera \(Admin\)$/,
    );
  });

  it("leaves out the review while the version waits", () => {
    const text = acknowledgementText({
      added_by: EDITOR,
      added_at: "2026-12-22T06:02:00Z",
      review: null,
      reviewed_by: null,
      reviewed_at: null,
    });
    expect(text).toMatch(/^Added .+ by Ravi \(Knowledge editor\)$/);
  });

  it("falls back to the older fields for sources from before version records", () => {
    const old = source({
      version_added_by: null,
      version_added_at: null,
      version_review: null,
      version_reviewed_by: null,
      version_reviewed_at: null,
    }) as unknown as KnowledgeSource;
    expect(sourceAcknowledgement(old)).toMatch(/^Added .+ by Ravi · Approved .+ by Asha$/);
  });
});

describe("Knowledge page: versions", () => {
  it("shows who added and approved the newest version, with their role", async () => {
    mockFetch({ ...sessionAs("viewer"), [LIST]: () => page([source()]) });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("listitem", { name: "Help centre" });
    expect(
      within(row).getByText(/Added .+ by Asha \(Owner\) · Approved .+ by Asha \(Owner\)/),
    ).toBeInTheDocument();
  });

  it("lists every version with its acknowledgement, newest first", async () => {
    mockFetch({ ...sessionAs("viewer"), [LIST]: () => page([source()]), [VERSIONS]: HISTORY });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("listitem", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "History" }));

    const dialog = await screen.findByRole("dialog", { name: "History of Help centre" });
    const first = await within(dialog).findByRole("listitem", { name: "Version 1" });
    const newest = within(dialog).getByRole("listitem", { name: "Version 2" });
    expect(within(newest).getByText("In use")).toBeInTheDocument();
    expect(
      within(first).getByText(
        /Added .+ by Ravi \(Knowledge editor\) · Approved .+ by Meera \(Admin\)/,
      ),
    ).toBeInTheDocument();
    expect(within(first).getByText("https://www.acme.com/old-help")).toBeInTheDocument();
    // a viewer may look, not use an older version
    expect(within(dialog).queryByRole("button", { name: "Use this version" })).toBeNull();
  });

  it("previews an older version", async () => {
    const backend = mockFetch({
      ...sessionAs("viewer"),
      [LIST]: () => page([source()]),
      [VERSIONS]: HISTORY,
      [PREVIEW]: () =>
        json({
          type: "url",
          file_url: null,
          file_name: null,
          content_type: null,
          size_bytes: null,
          expires_at: null,
          website_url: "https://www.acme.com/old-help",
          question: null,
          answer: null,
        }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    const first = await screen.findByRole("listitem", { name: "Version 1" });
    await user.click(within(first).getByRole("button", { name: "Preview" }));

    const preview = await screen.findByRole("dialog", { name: "Help centre · version 1" });
    expect(
      await within(preview).findByRole("link", { name: "https://www.acme.com/old-help" }),
    ).toBeInTheDocument();
    expect(new URL(backend.calls(PREVIEW)[0].url).searchParams.get("version")).toBe("1");
  });

  it("uses an older version again: a new version that waits for approval", async () => {
    const backend = mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () => page([source()]),
      [VERSIONS]: HISTORY,
      [RESTORE_1]: () =>
        json(source({ version: 3, status: "pending", url: "https://www.acme.com/old-help" })),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    const first = await screen.findByRole("listitem", { name: "Version 1" });
    // the newest version cannot be "used again"
    const newest = screen.getByRole("listitem", { name: "Version 2" });
    expect(within(newest).queryByRole("button", { name: "Use this version" })).toBeNull();

    await user.click(within(first).getByRole("button", { name: "Use this version" }));
    const confirm = screen.getByRole("dialog", { name: "Use version 1 again?" });
    expect(confirm).toHaveTextContent("This makes version 3 from version 1.");
    expect(confirm).toHaveTextContent("An owner or admin must approve it");
    await user.click(within(confirm).getByRole("button", { name: "Use this version" }));

    expect(
      await screen.findByText(
        'Version 1 of "Help centre" was copied as version 3. It is waiting for an owner or admin to approve it.',
      ),
    ).toBeInTheDocument();
    expect(backend.calls(RESTORE_1)).toHaveLength(1);
    expect(screen.queryByRole("dialog", { name: "History of Help centre" })).toBeNull();
  });

  it("shows a clear message when the version cannot be used again", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source()]),
      [VERSIONS]: HISTORY,
      [RESTORE_1]: () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    const first = await screen.findByRole("listitem", { name: "Version 1" });
    await user.click(within(first).getByRole("button", { name: "Use this version" }));
    await user.click(
      within(screen.getByRole("dialog", { name: "Use version 1 again?" })).getByRole("button", {
        name: "Use this version",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This version cannot be used again right now",
    );
  });

  it("offers no 'Use this version' while a version is being processed", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ status: "pending" })]),
      [VERSIONS]: HISTORY,
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    await screen.findByRole("listitem", { name: "Version 1" });
    expect(screen.queryByRole("button", { name: "Use this version" })).toBeNull();
  });

  it("has no history for learned answers", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ type: "learned_answer", name: "Reset password", url: null })]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("listitem", { name: "Reset password" });
    expect(within(row).queryByRole("button", { name: "History" })).toBeNull();
  });

  it("closes the history with Escape", async () => {
    mockFetch({ ...sessionAs("viewer"), [LIST]: () => page([source()]), [VERSIONS]: HISTORY });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    await screen.findByRole("dialog", { name: "History of Help centre" });
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "History of Help centre" })).toBeNull(),
    );
  });
});
