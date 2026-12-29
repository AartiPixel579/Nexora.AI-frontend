/**
 * Knowledge: who added and approved each version (with their role then), history, and requests
 * with a reason that an owner or admin approves: make an older version live, delete (0027).
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  acknowledgementText,
  actorText,
  restoreText,
  sourceAcknowledgement,
} from "@/lib/knowledge";
import type { KnowledgeSource } from "@/lib/api";
import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { OWNER, renderWithProviders, sessionAs } from "@/test/render";

import KnowledgePage from "./page";

const LIST = "GET /api/core/v1/knowledge-sources";
const VERSIONS = "GET /api/core/v1/knowledge-sources/s1/versions";
const ASK = "POST /api/core/v1/knowledge-sources/s1/requests";
const APPROVE = "POST /api/core/v1/knowledge-sources/s1/requests/r1/approve";
const REJECT = "POST /api/core/v1/knowledge-sources/s1/requests/r1/reject";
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
    last_request: null,
    deleted_at: null,
    removed_after: null,
    can_restore: false,
    ...overrides,
  };
}

function request(overrides: Record<string, unknown> = {}) {
  return {
    id: "r1",
    kind: "restore",
    version: 1,
    reason: "Version 2 has wrong prices",
    state: "pending",
    requested_by: EDITOR,
    requested_at: "2026-12-22T07:00:00Z",
    decided_by: null,
    decided_at: null,
    decision_note: null,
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

describe("restore text (decision 0034)", () => {
  const now = new Date("2027-01-01T12:00:00Z");
  const deleted = (fields: Partial<KnowledgeSource>) =>
    restoreText({ ...(source() as unknown as KnowledgeSource), status: "deleted", ...fields }, now);

  it("counts the days left, at least one", () => {
    expect(deleted({ can_restore: true, removed_after: "2027-01-03T12:00:00Z" })).toMatch(
      /\(2 days left\)/,
    );
    expect(deleted({ can_restore: true, removed_after: "2027-01-01T13:00:00Z" })).toMatch(
      /\(1 day left\)/,
    );
  });

  it("explains sources deleted before restoring existed", () => {
    expect(deleted({ can_restore: false, removed_after: null })).toBe(
      "Cannot be restored (deleted before restoring was possible).",
    );
  });

  it("says nothing for sources that are not deleted", () => {
    expect(restoreText(source() as unknown as KnowledgeSource, now)).toBeNull();
  });
});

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
    mockFetch({ ...sessionAs("knowledge_editor"), [LIST]: () => page([source()]) });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    // short, as in the mockup; the full text with dates on hover
    expect(within(row).getByText("Asha (Owner)")).toBeInTheDocument();
    // the approver with their role in brackets (Aarti, 2026-12-29)
    const approved = within(row).getByText("Approved by Asha (Owner)");
    expect(approved.closest("td")).toHaveAttribute(
      "title",
      expect.stringMatching(/Added .+ by Asha \(Owner\) · Approved .+ by Asha \(Owner\)/),
    );
  });

  it("lists every version with its acknowledgement, newest first", async () => {
    mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () => page([source()]),
      [VERSIONS]: HISTORY,
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "History" }));

    const dialog = await screen.findByRole("dialog", { name: "History of Help centre" });
    const first = await within(dialog).findByRole("listitem", { name: "Version 1" });
    const newest = within(dialog).getByRole("listitem", { name: "Version 2" });
    expect(within(newest).getByText("Live")).toBeInTheDocument();
    expect(
      within(first).getByText(
        /Added .+ by Ravi \(Knowledge editor\) · Approved .+ by Meera \(Admin\)/,
      ),
    ).toBeInTheDocument();
    expect(within(first).getByText("https://www.acme.com/old-help")).toBeInTheDocument();
  });

  it("previews an older version", async () => {
    const backend = mockFetch({
      ...sessionAs("knowledge_editor"),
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

  it("asks to make an older version live, with a reason for the approver", async () => {
    const backend = mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () => page([source()]),
      [VERSIONS]: HISTORY,
      [ASK]: () => json(source({ last_request: request() }), 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    const first = await screen.findByRole("listitem", { name: "Version 1" });
    // the live version has nothing to ask for
    const live = screen.getByRole("listitem", { name: "Version 2" });
    expect(within(live).queryByRole("button", { name: "Make live" })).toBeNull();

    await user.click(within(first).getByRole("button", { name: "Make live" }));
    const confirm = screen.getByRole("dialog", { name: "Make version 1 live again?" });
    expect(confirm).toHaveTextContent("An owner or admin must approve this first");
    expect(confirm).toHaveTextContent("No new version is made.");
    const send = within(confirm).getByRole("button", { name: "Send request" });
    expect(send).toBeDisabled(); // a reason is required
    await user.type(
      within(confirm).getByLabelText(/Why should this version go live again/),
      "Version 2 has wrong prices",
    );
    await user.click(send);

    expect(
      await screen.findByText(
        'Request sent: make version 1 of "Help centre" live again. An owner or admin must approve it.',
      ),
    ).toBeInTheDocument();
    expect(await backend.calls(ASK)[0].json()).toEqual({
      kind: "restore",
      version: 1,
      reason: "Version 2 has wrong prices",
    });
  });

  it("shows a clear message when the version cannot be made live", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source()]),
      [VERSIONS]: HISTORY,
      [ASK]: () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    const first = await screen.findByRole("listitem", { name: "Version 1" });
    await user.click(within(first).getByRole("button", { name: "Make live" }));
    const confirm = screen.getByRole("dialog", { name: "Make version 1 live again?" });
    await user.type(within(confirm).getByRole("textbox"), "Because");
    await user.click(within(confirm).getByRole("button", { name: "Send request" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This version cannot be made live right now",
    );
  });

  it("says 'Read again' for a newest version that failed (it never went live)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ status: "failed", version: 3, active_version: null })]),
      [VERSIONS]: () =>
        json({
          page: 1,
          page_size: 20,
          total: 1,
          items: [version({ version: 3, is_newest: true, is_active: false })],
        }),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    await user.click(await screen.findByRole("button", { name: "History" }));
    const newest = await screen.findByRole("listitem", { name: "Version 3" });
    expect(within(newest).queryByRole("button", { name: "Make live" })).toBeNull();
    await user.click(within(newest).getByRole("button", { name: "Read again" }));
    expect(screen.getByRole("dialog", { name: "Read version 3 again?" })).toBeInTheDocument();
  });

  it("offers no 'Make live' while a version is processed or a request waits", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          source({ id: "s1", status: "pending" }),
          source({ id: "s2", name: "Prices", last_request: request() }),
        ]),
      "GET /api/core/v1/knowledge-sources/s1/versions": HISTORY,
      "GET /api/core/v1/knowledge-sources/s2/versions": HISTORY,
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    for (const name of ["Help centre", "Prices"]) {
      const row = await screen.findByRole("row", { name });
      await user.click(within(row).getByRole("button", { name: "History" }));
      await screen.findByRole("listitem", { name: "Version 1" });
      expect(screen.queryByRole("button", { name: "Make live" })).toBeNull();
      await user.click(screen.getByRole("button", { name: "Close" }));
    }
  });

  it("shows a waiting request with its reason; an owner approves it", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ last_request: request() })]),
      [APPROVE]: () =>
        json(
          source({ version: 1, status: "approved", last_request: request({ state: "approved" }) }),
        ),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(
      within(row).getByText(
        /^Waiting for approval · Ravi \(Knowledge editor\) asked .+ to make version 1 live again: "Version 2 has wrong prices"$/,
      ),
    ).toBeInTheDocument();
    // one change at a time: no delete or new version while the request waits
    expect(within(row).queryByRole("button", { name: "Delete" })).toBeNull();
    expect(within(row).queryByRole("button", { name: "Read website again" })).toBeNull();

    await user.click(within(row).getByRole("button", { name: "Approve request" }));

    expect(
      await screen.findByText(
        'Version 1 of "Help centre" is being read again. The chatbot switches to it when it is ready.',
      ),
    ).toBeInTheDocument();
    expect(backend.calls(APPROVE)).toHaveLength(1);
  });

  it("an owner rejects a request with a reason", async () => {
    const backend = mockFetch({
      ...sessionAs("admin"),
      [LIST]: () => page([source({ last_request: request({ kind: "delete", version: null }) })]),
      [REJECT]: () => json(source()),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "Reject request" }));
    const dialog = screen.getByRole("dialog", { name: "Reject this request?" });
    expect(dialog).toHaveTextContent("delete this source");
    await user.type(within(dialog).getByLabelText(/Why\?/), "Still used by sales");
    await user.click(within(dialog).getByRole("button", { name: "Reject request" }));

    expect(
      await screen.findByText('The request for "Help centre" was rejected. Nothing changed.'),
    ).toBeInTheDocument();
    expect(await backend.calls(REJECT)[0].json()).toEqual({ reason: "Still used by sales" });
  });

  it("an editor sees the waiting request but cannot decide it", async () => {
    mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () => page([source({ last_request: request() })]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(within(row).getByText(/^Waiting for approval/)).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "Approve request" })).toBeNull();
  });

  it("deleting asks for a reason and an approval", async () => {
    const backend = mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () => page([source()]),
      [ASK]: () =>
        json(
          source({ last_request: request({ kind: "delete", version: null, reason: "Old" }) }),
          201,
        ),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    await user.click(within(row).getByRole("button", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: 'Ask to delete "Help centre"?' });
    expect(dialog).toHaveTextContent("An owner or admin must approve this first");
    expect(dialog).toHaveTextContent("restored for 30 days; after that it is removed permanently");
    expect(within(dialog).getByRole("button", { name: "Send request" })).toBeDisabled();
    await user.type(within(dialog).getByLabelText(/Why should it be deleted/), "Old");
    await user.click(within(dialog).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByText(
        'Request sent: delete "Help centre". An owner or admin must approve it.',
      ),
    ).toBeInTheDocument();
    expect(await backend.calls(ASK)[0].json()).toEqual({ kind: "delete", reason: "Old" });
  });

  it("a deleted source stays listed with who asked, why and who approved", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          source({
            status: "deleted",
            active_version: null,
            last_request: request({
              kind: "delete",
              version: null,
              reason: "Replaced by the new FAQ",
              state: "approved",
              decided_by: BOSS,
              decided_at: "2026-12-22T08:00:00Z",
            }),
          }),
        ]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(within(row).getByText("Deleted", { selector: "span" })).toBeInTheDocument();
    expect(
      within(row).getByText(
        /^Deleted · Ravi \(Knowledge editor\) asked .+ to delete this source: "Replaced by the new FAQ" · Approved .+ by Asha \(Owner\)$/,
      ),
    ).toBeInTheDocument();
    // only its history can still be opened
    expect(
      within(row)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["History"]);
  });

  // -------------------------------------------------------------------
  // Restoring deleted sources (decision 0034)
  // -------------------------------------------------------------------
  const DELETED_REQUEST = request({
    kind: "delete",
    version: null,
    reason: "Old",
    state: "approved",
    decided_by: BOSS,
    decided_at: "2026-12-22T08:00:00Z",
  });
  const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

  it("shows Deleting while the content is removed, then nothing to restore yet", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ status: "deleting", last_request: DELETED_REQUEST })]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(within(row).getByText("Deleting", { selector: "span" })).toBeInTheDocument();
    expect(
      within(row).getByText(/^Being deleted: the chatbot no longer uses it/),
    ).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "Restore" })).toBeNull();
  });

  it("an editor asks to restore a deleted source, with a reason", async () => {
    const backend = mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () =>
        page([
          source({
            status: "deleted",
            active_version: null,
            deleted_at: "2026-12-22T08:00:00Z",
            removed_after: inDays(12.5),
            can_restore: true,
            last_request: DELETED_REQUEST,
          }),
        ]),
      [ASK]: () =>
        json(
          source({
            status: "deleted",
            last_request: request({ kind: "undelete", version: null, reason: "Still sold" }),
          }),
          201,
        ),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(
      within(row).getByText(
        /^Can be restored until .+ \(13 days left\)\. After that it is removed permanently\.$/,
      ),
    ).toBeInTheDocument();
    await user.click(within(row).getByRole("button", { name: "Restore" }));
    const dialog = screen.getByRole("dialog", { name: 'Ask to restore "Help centre"?' });
    expect(dialog).toHaveTextContent("from the website as it is now");
    await user.type(within(dialog).getByLabelText(/Why should it come back/), "Still sold");
    await user.click(within(dialog).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByText(
        'Request sent: restore "Help centre". An owner or admin must approve it.',
      ),
    ).toBeInTheDocument();
    expect(await backend.calls(ASK)[0].json()).toEqual({ kind: "undelete", reason: "Still sold" });
  });

  it("an owner approves the restore and it is read again", async () => {
    const waiting = request({ kind: "undelete", version: null, reason: "Still sold" });
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ status: "deleted", can_restore: true, last_request: waiting })]),
      [APPROVE]: () =>
        json(
          source({
            status: "approved",
            version: 3,
            last_request: { ...waiting, state: "approved" },
          }),
        ),
    });
    const user = userEvent.setup();
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(
      within(row).getByText(/to restore this deleted source: "Still sold"$/),
    ).toBeInTheDocument();
    // one request at a time: no second Restore while it waits
    expect(within(row).queryByRole("button", { name: "Restore" })).toBeNull();
    await user.click(within(row).getByRole("button", { name: "Approve request" }));

    expect(
      await screen.findByText(
        '"Help centre" was restored and is being read again. The chatbot uses it once it is ready.',
      ),
    ).toBeInTheDocument();
  });

  it("after the restore time it cannot be restored and says when it is removed", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () =>
        page([
          source({
            status: "deleted",
            removed_after: inDays(-0.1),
            can_restore: false,
            last_request: DELETED_REQUEST,
          }),
        ]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(
      within(row).getByText(/^Cannot be restored\. It is removed permanently on /),
    ).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "Restore" })).toBeNull();
  });

  it("a rejected request says who rejected it and why", async () => {
    mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () =>
        page([
          source({
            last_request: request({
              state: "rejected",
              decided_by: { id: "a1", name: "Meera", role: "admin" },
              decided_at: "2026-12-22T08:00:00Z",
              decision_note: "Prices are right",
            }),
          }),
        ]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Help centre" });
    expect(
      within(row).getByText(/^Request rejected .+ by Meera \(Admin\): "Prices are right" · /),
    ).toBeInTheDocument();
  });

  it("has no history for learned answers", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([source({ type: "learned_answer", name: "Reset password", url: null })]),
    });
    renderWithProviders(<KnowledgePage />);

    const row = await screen.findByRole("row", { name: "Reset password" });
    expect(within(row).queryByRole("button", { name: "History" })).toBeNull();
  });

  it("closes the history with Escape", async () => {
    mockFetch({
      ...sessionAs("knowledge_editor"),
      [LIST]: () => page([source()]),
      [VERSIONS]: HISTORY,
    });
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
