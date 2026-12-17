/** Form templates (F08): the requests follow forms.yaml, and its errors land on the right field. */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { renderWithProviders, sessionAs } from "@/test/render";

import FormsPage from "./page";

const BASE = "/api/forms/v1/forms/templates";
const LIST = `GET ${BASE}`;
const CREATE = `POST ${BASE}`;
const UPLOAD_URL = `POST ${BASE}/upload-url`;
const ONE = (id = "t1") => `GET ${BASE}/${id}`;
const CHANGE = (id = "t1") => `PATCH ${BASE}/${id}`;
const ARCHIVE = (id = "t1") => `DELETE ${BASE}/${id}`;
const DOCUMENT = (id = "t1") => `GET ${BASE}/${id}/document`;
const STORAGE = "http://localhost:8333/nexora-local/tenants/x/forms/uploads/kyc.pdf";
const PDF = "application/pdf";

type Template = Record<string, unknown>;

function template(changes: Template = {}): Template {
  return {
    id: "t1",
    name: "KYC form",
    description: null,
    version: 2,
    status: "active",
    document_file_name: "kyc.pdf",
    fields: [
      {
        key: "full_name",
        label: "Full name",
        type: "text",
        required: true,
        sensitive: false,
        prompt: null,
        help: null,
        choices: null,
      },
      {
        key: "pan_number",
        label: "PAN number",
        type: "pan",
        required: true,
        sensitive: true,
        prompt: null,
        help: null,
        choices: null,
      },
    ],
    created_at: "2026-12-10T08:00:00Z",
    updated_at: "2026-12-16T08:00:00Z",
    ...changes,
  };
}

const page = (items: Template[], total = items.length) =>
  json({ page: 1, page_size: 20, total, items });

const query = (request: Request) => new URL(request.url).searchParams;

afterEach(() => {
  vi.unstubAllGlobals();
});

async function openTemplate(user: ReturnType<typeof userEvent.setup>, name = "KYC form") {
  const row = await screen.findByRole("listitem", { name });
  await user.click(within(row).getByRole("button", { name: /Edit|View/ }));
  return screen.findByRole("form", { name });
}

const fieldBox = (title: string) => screen.getByRole("group", { name: title });

describe("Form templates page", () => {
  it("lists active templates first, and others with the filter", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: [
        () => page([template()]),
        () => page([template({ id: "t2", name: "Old form", status: "archived" })]),
        () => page([template(), template({ id: "t2", name: "Old form", status: "archived" })]),
      ],
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);

    const row = await screen.findByRole("listitem", { name: "KYC form" });
    expect(row).toHaveTextContent("Version 2 · 2 fields · kyc.pdf");
    expect(query(backend.calls(LIST)[0]).get("status")).toBe("active");

    await user.selectOptions(screen.getByLabelText("Show"), "Archived");
    const old = await screen.findByRole("listitem", { name: "Old form" });
    expect(old).toHaveTextContent("Archived");
    expect(within(old).getByRole("button", { name: "View" })).toBeInTheDocument(); // read only
    expect(query(backend.calls(LIST)[1]).get("status")).toBe("archived");

    await user.selectOptions(screen.getByLabelText("Show"), "All");
    await waitFor(() => expect(backend.calls(LIST)).toHaveLength(3));
    expect(query(backend.calls(LIST)[2]).has("status")).toBe(false); // no status = all
  });

  it("creates a template: upload link, PUT to storage, then create with the object key", async () => {
    const backend = mockFetch({
      ...sessionAs("admin"),
      [LIST]: () => page([]),
      [UPLOAD_URL]: () => json({ upload_url: STORAGE, object_key: "up-1", expires_in: 900 }),
      [`PUT ${STORAGE}`]: () => new Response(null, { status: 200 }),
      [CREATE]: () => json(template({ id: "t9", name: "Loan form", version: 1 }), 201),
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);

    await user.click(await screen.findByRole("button", { name: "New template" }));
    await user.type(screen.getByLabelText("Name"), "Loan form");
    await user.upload(
      screen.getByLabelText("PDF or DOCX"),
      new File(["%PDF"], "kyc.pdf", { type: PDF }),
    );

    const first = fieldBox("Field 1");
    await user.type(within(first).getByLabelText("Label"), "Monthly income");
    expect(within(first).getByLabelText("Key")).toHaveValue("monthly_income"); // from the label
    await user.selectOptions(within(first).getByLabelText("Type"), "Number");
    await user.type(within(first).getByLabelText("Smallest number"), "1000");

    await user.click(screen.getByRole("button", { name: "Add field" }));
    const second = fieldBox("Field 2");
    await user.type(within(second).getByLabelText("Label"), "Aadhaar");
    await user.clear(within(second).getByLabelText("Key"));
    await user.type(within(second).getByLabelText("Key"), "aadhaar_no");
    await user.selectOptions(within(second).getByLabelText("Type"), "Aadhaar number");
    await user.click(within(second).getByLabelText("Required"));

    await user.click(screen.getByRole("button", { name: "Create template" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      '"Loan form" was created (version 1).',
    );
    expect(backend.keys().filter((key) => !key.includes("auth"))).toEqual([
      LIST,
      UPLOAD_URL,
      "PUT /nexora-local/tenants/x/forms/uploads/kyc.pdf",
      CREATE,
      LIST,
    ]);
    expect(await backend.calls(UPLOAD_URL)[0].json()).toEqual({
      file_name: "kyc.pdf",
      content_type: PDF,
      size_bytes: 4,
    });
    expect(await backend.calls(CREATE)[0].json()).toEqual({
      name: "Loan form",
      description: null,
      document_object_key: "up-1",
      fields: [
        {
          key: "monthly_income",
          label: "Monthly income",
          type: "number",
          required: true,
          sensitive: false,
          prompt: null,
          help: null,
          choices: null,
          rules: { min: 1000 },
        },
        {
          key: "aadhaar_no",
          label: "Aadhaar",
          type: "aadhaar",
          required: false,
          sensitive: true,
          prompt: null,
          help: null,
          choices: null,
        },
      ],
    });
  });

  it("shows only the rules the type allows, choices for choice, and aadhaar/pan always sensitive", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);
    await user.click(await screen.findByRole("button", { name: "New template" }));
    const box = fieldBox("Field 1");
    const type = within(box).getByLabelText("Type");

    // text (the default): length and pattern, each saying it is optional
    expect(within(box).getByLabelText("Minimum length")).toHaveAccessibleDescription(
      "Characters. Leave empty for no minimum.",
    );
    expect(within(box).getByLabelText("Exact format (optional)")).toBeInTheDocument();
    expect(within(box).queryByLabelText("Smallest number")).not.toBeInTheDocument();

    await user.selectOptions(type, "Date");
    expect(within(box).getByLabelText("Earliest date")).toHaveAttribute("type", "date");
    expect(within(box).queryByLabelText("Minimum length (characters)")).not.toBeInTheDocument();

    await user.selectOptions(type, "Choice (pick one)");
    expect(within(box).getByLabelText("Choices (one per line)")).toBeInTheDocument();
    expect(within(box).queryByLabelText("Earliest date")).not.toBeInTheDocument();

    const sensitive = within(box).getByLabelText(/Sensitive/);
    expect(sensitive).not.toBeChecked();
    await user.selectOptions(type, "PAN number");
    expect(sensitive).toBeChecked();
    expect(sensitive).toBeDisabled();
    expect(within(box).queryByLabelText("Choices (one per line)")).not.toBeInTheDocument();
  });

  it("puts the server's errors next to the right field and rule", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([]),
      [CREATE]: () =>
        apiError(400, "validation_error", {
          fields: [
            { key: ["Used by another field."] },
            { rules: { min: ["Must not be greater than max."] } },
            { key: ["Used by another field."] },
          ],
          fields_errors: ["Field keys must be unique."],
        }),
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);
    await user.click(await screen.findByRole("button", { name: "New template" }));
    await user.type(screen.getByLabelText("Name"), "Bad form");
    await user.type(within(fieldBox("Field 1")).getByLabelText("Label"), "Name");
    await user.click(screen.getByRole("button", { name: "Add field" }));
    await user.type(within(fieldBox("Field 2")).getByLabelText("Label"), "Age");
    await user.selectOptions(within(fieldBox("Age")).getByLabelText("Type"), "Number");
    await user.click(screen.getByRole("button", { name: "Add field" }));
    await user.type(within(fieldBox("Field 3")).getByLabelText("Label"), "Name");

    await user.click(screen.getByRole("button", { name: "Create template" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Field keys must be unique.");
    const [first, third] = screen.getAllByRole("group", { name: "Name" }); // fields 1 and 3
    expect(within(first).getByLabelText("Key")).toHaveAccessibleDescription(
      "Used by another field.",
    );
    expect(within(third).getByLabelText("Key")).toHaveAccessibleDescription(
      "Used by another field.",
    );
    expect(within(fieldBox("Age")).getByLabelText("Smallest number")).toHaveAccessibleDescription(
      "Must not be greater than max.",
    );
    // still on the editor, nothing lost
    expect(screen.getByLabelText("Name", { selector: "input" })).toHaveValue("Bad form");
  });

  it("saves a change as a new version, with the whole field list and no new document", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([template()]),
      [ONE()]: () => json(template()),
      [CHANGE()]: () => json(template({ version: 3 })),
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);
    await openTemplate(user);

    expect(screen.getByText("Version 2")).toBeInTheDocument();
    expect(within(fieldBox("PAN number")).getByLabelText(/Sensitive/)).toBeDisabled();
    // move PAN up, then remove the full name
    await user.click(screen.getByRole("button", { name: "Move PAN number up" }));
    await user.click(screen.getByRole("button", { name: "Remove Full name" }));
    await user.click(screen.getByRole("button", { name: "Save as new version" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      '"KYC form" was saved as version 3.',
    );
    const body = await backend.calls(CHANGE())[0].json();
    expect(body).not.toHaveProperty("document_object_key"); // the current document stays
    expect(body.fields.map((field: { key: string }) => field.key)).toEqual(["pan_number"]);
    expect(body.name).toBe("KYC form");
  });

  it("explains when the template was archived in the meantime (409)", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([template()]),
      [ONE()]: () => json(template()),
      [CHANGE()]: () => apiError(409, "conflict"),
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);
    await openTemplate(user);
    await user.click(screen.getByRole("button", { name: "Save as new version" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This template was archived in the meantime, so it can no longer be changed.",
    );
  });

  it("archives only after confirming, and says it cannot be undone", async () => {
    const backend = mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([template()]),
      [ONE()]: () => json(template()),
      [ARCHIVE()]: () => new Response(null, { status: 204 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);
    await openTemplate(user);

    await user.click(screen.getByRole("button", { name: "Archive" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("This cannot be undone.");
    expect(backend.calls(ARCHIVE())).toHaveLength(0);
    await user.click(within(dialog).getByRole("button", { name: "Archive template" }));

    expect(await screen.findByRole("status")).toHaveTextContent('"KYC form" was archived.');
    expect(backend.calls(ARCHIVE())).toHaveLength(1);
  });

  it("shows an archived template read only", async () => {
    mockFetch({
      ...sessionAs("owner"),
      [LIST]: () => page([template({ status: "archived" })]),
      [ONE()]: () => json(template({ status: "archived" })),
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);
    await openTemplate(user);

    expect(screen.getByText(/Archived \(read only\)/)).toBeInTheDocument();
    expect(screen.getByLabelText("Name", { selector: "input" })).toBeDisabled();
    expect(within(fieldBox("Full name")).getByLabelText("Label")).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save as new version" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add field" })).not.toBeInTheDocument();
  });

  it("opens the uploaded document through a short-lived link (owners and admins)", async () => {
    const open = vi.fn();
    vi.stubGlobal("open", open);
    mockFetch({
      ...sessionAs("admin"),
      [LIST]: () => page([template()]),
      [ONE()]: () => json(template()),
      [DOCUMENT()]: () =>
        json({ download_url: "http://localhost:8333/signed/kyc.pdf", expires_in: 300 }),
    });
    const user = userEvent.setup();
    renderWithProviders(<FormsPage />);
    await openTemplate(user);

    expect(screen.getByText(/Current: kyc.pdf/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View document" }));
    await waitFor(() =>
      expect(open).toHaveBeenCalledWith(
        "http://localhost:8333/signed/kyc.pdf",
        "_blank",
        "noopener",
      ),
    );
  });

  it("refuses a file that is not a PDF or DOCX before uploading", async () => {
    const backend = mockFetch({ ...sessionAs("owner"), [LIST]: () => page([]) });
    const user = userEvent.setup({ applyAccept: false });
    renderWithProviders(<FormsPage />);
    await user.click(await screen.findByRole("button", { name: "New template" }));
    await user.upload(
      screen.getByLabelText("PDF or DOCX"),
      new File(["x"], "photo.png", { type: "image/png" }),
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Choose a PDF or Word (DOCX) document.");
    expect(backend.keys()).not.toContain(UPLOAD_URL);
  });

  it.each(["viewer", "agent", "knowledge_editor"] as const)(
    "lets a %s look but not change anything",
    async (role) => {
      const backend = mockFetch({
        ...sessionAs(role),
        [LIST]: () => page([template()]),
        [ONE()]: () => json(template()),
      });
      const user = userEvent.setup();
      renderWithProviders(<FormsPage />);

      expect(await screen.findByRole("listitem", { name: "KYC form" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "New template" })).not.toBeInTheDocument();
      await openTemplate(user);

      expect(screen.getByLabelText("Name", { selector: "input" })).toBeDisabled();
      expect(screen.queryByRole("button", { name: "Save as new version" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "View document" })).not.toBeInTheDocument();
      expect(backend.keys()).not.toContain(DOCUMENT());
    },
  );

  it("shows the server's message when the list cannot be loaded", async () => {
    mockFetch({ ...sessionAs("owner"), [LIST]: () => apiError(500, "internal_error") });
    renderWithProviders(<FormsPage />);

    expect(
      await screen.findByText("The server is not reachable right now. Try again soon."),
    ).toBeVisible();
  });
});
