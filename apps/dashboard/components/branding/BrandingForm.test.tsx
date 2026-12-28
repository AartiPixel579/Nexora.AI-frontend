import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";

import type { TenantSettings } from "@/lib/api";
import { apiError, json, mockFetch } from "@/test/fetch-mock";
import { SETTINGS } from "@/test/render";

import { BrandingForm, buildChange } from "./BrandingForm";

const PATCH = "PATCH /api/core/v1/tenant/settings";

function renderForm(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe("BrandingForm", () => {
  it("updates the live preview while typing", async () => {
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["branding"]} />);

    await user.clear(screen.getByLabelText("Assistant name"));
    await user.type(screen.getByLabelText("Assistant name"), "Acme Bot");
    await user.clear(screen.getByLabelText("Welcome message"));
    await user.type(screen.getByLabelText("Welcome message"), "Namaste!");

    const preview = screen.getByRole("figure", { name: "Widget preview" });
    expect(within(preview).getByText("Acme Bot")).toBeInTheDocument();
    expect(within(preview).getByText("Namaste!")).toBeInTheDocument();
  });

  it("saves only the shown fields, with the version being edited", async () => {
    const saved: TenantSettings = { ...SETTINGS, version: 2, chatbot_name: "Acme Bot" };
    const backend = mockFetch({ [PATCH]: () => json(saved) });
    const onSaved = vi.fn();
    const user = userEvent.setup();
    renderForm(
      <BrandingForm settings={SETTINGS} canEdit sections={["branding"]} onSaved={onSaved} />,
    );

    await user.clear(screen.getByLabelText("Assistant name"));
    await user.type(screen.getByLabelText("Assistant name"), "Acme Bot");
    await user.clear(screen.getByLabelText("Main colour"));
    await user.type(screen.getByLabelText("Main colour"), "#DC2626");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    const body = await backend.calls(PATCH)[0].json();
    expect(body).toEqual({
      expected_version: 1,
      display_name: "Acme",
      colors: { ...SETTINGS.colors, primary: "#DC2626" },
      chatbot_name: "Acme Bot",
      welcome_message: "Hi! How can we help?",
      tagline: null,
    });
    expect(body).not.toHaveProperty("languages");
    expect(body).not.toHaveProperty("logo_object_key"); // logo not touched
  });

  it("explains a conflict (409) and offers to reload", async () => {
    mockFetch({ [PATCH]: () => apiError(409, "conflict") });
    const onReload = vi.fn();
    const user = userEvent.setup();
    renderForm(
      <BrandingForm settings={SETTINGS} canEdit sections={["branding"]} onReload={onReload} />,
    );

    await user.type(screen.getByLabelText("Subtitle (optional)"), "Fast answers");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/someone else changed/i);
    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(onReload).toHaveBeenCalled();
  });

  it("shows the backend's message at the field (e.g. a nested colour)", async () => {
    mockFetch({
      [PATCH]: () =>
        apiError(400, "validation_error", { colors: { secondary: ["Server says no."] } }),
    });
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["branding"]} />);

    await user.type(screen.getByLabelText("Subtitle (optional)"), "x");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Server says no.")).toBeInTheDocument();
  });

  it("does not allow saving an invalid colour code", async () => {
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["branding"]} />);

    await user.clear(screen.getByLabelText("Main colour"));
    await user.type(screen.getByLabelText("Main colour"), "red");

    expect(screen.getByText("Use a colour code like #4F46E5.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("has no default language to choose, and keeps it one of the chosen languages", async () => {
    const backend = mockFetch({ [PATCH]: () => json({ ...SETTINGS, version: 2 }) });
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["languages"]} />);

    await user.click(screen.getByLabelText(/^Hindi/));
    await user.click(screen.getByLabelText(/^English/)); // the default is unticked
    expect(screen.queryByLabelText("Default language")).toBeNull(); // chat follows the visitor
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(backend.calls(PATCH)).toHaveLength(1));
    expect(await backend.calls(PATCH)[0].json()).toEqual({
      expected_version: 1,
      languages: ["hi"],
      default_language: "hi",
    });
  });

  it("offers exactly the five supported languages and no other code (0030)", () => {
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["languages"]} />);

    const boxes = screen.getAllByRole("checkbox").map((box) => box.closest("label")?.textContent);
    expect(boxes).toEqual([
      "English (en)",
      "Hindi (hi)",
      "German (de)",
      "Spanish (es)",
      "French (fr)",
    ]);
    expect(screen.queryByLabelText("Other language code")).not.toBeInTheDocument();
  });

  it("sends the languages in the list's order, whatever the clicking order", async () => {
    const backend = mockFetch({ [PATCH]: () => json({ ...SETTINGS, version: 2 }) });
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["languages"]} />);

    await user.click(screen.getByLabelText(/^French/));
    await user.click(screen.getByLabelText(/^Hindi/));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(backend.calls(PATCH)).toHaveLength(1));
    expect((await backend.calls(PATCH)[0].json()).languages).toEqual(["en", "hi", "fr"]);
  });

  it("cannot be saved with no language ticked", async () => {
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["languages"]} />);

    await user.click(screen.getByLabelText(/^English/));

    expect(screen.getByText("Choose at least one language.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("discards unsaved changes without saving or reloading", async () => {
    const backend = mockFetch({ [PATCH]: () => json({ ...SETTINGS, version: 2 }) });
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["branding", "languages"]} />);
    expect(screen.queryByRole("button", { name: "Discard changes" })).toBeNull(); // nothing yet

    await user.clear(screen.getByLabelText("Assistant name"));
    await user.type(screen.getByLabelText("Assistant name"), "Not this one");
    await user.clear(screen.getByLabelText("Main colour"));
    await user.type(screen.getByLabelText("Main colour"), "#000000");
    await user.click(screen.getByLabelText(/^Hindi/));
    expect(screen.getByText("Unsaved changes")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Discard changes" }));

    expect(screen.getByLabelText("Assistant name")).toHaveValue(SETTINGS.chatbot_name);
    expect(screen.getByLabelText("Main colour")).toHaveValue(SETTINGS.colors.primary);
    expect(screen.getByLabelText(/^Hindi/)).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Discard changes" })).toBeNull();
    expect(backend.calls(PATCH)).toHaveLength(0); // nothing was sent
  });

  it("is read-only for roles that may not change settings", () => {
    renderForm(
      <BrandingForm settings={SETTINGS} canEdit={false} sections={["branding", "languages"]} />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(/only an owner or admin/i);
    expect(screen.getByLabelText("Assistant name")).toBeDisabled();
    expect(screen.getByLabelText(/^Hindi/)).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("groups the editor as Identity, Look and Greeting with BRD names (decision 0011)", () => {
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["branding"]} />);

    const identity = screen.getByRole("group", { name: /^Identity/ });
    expect(within(identity).getByLabelText("Logo")).toBeInTheDocument();
    const look = screen.getByRole("group", { name: /^Look/ });
    expect(within(look).getByLabelText("Main colour")).toBeInTheDocument();
    const greeting = screen.getByRole("group", { name: /^Greeting/ });
    expect(within(greeting).getByLabelText("Assistant name")).toBeInTheDocument();
    expect(within(greeting).getByLabelText("Subtitle (optional)")).toBeInTheDocument();
    // the save bar shows up only once something changed
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
  });

  it("refuses a logo that is too large before uploading anything", async () => {
    const backend = mockFetch({});
    const user = userEvent.setup();
    renderForm(<BrandingForm settings={SETTINGS} canEdit sections={["branding"]} />);

    const big = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "logo.png", { type: "image/png" });
    await user.upload(screen.getByLabelText("Logo"), big);

    expect(await screen.findByText("The logo can be at most 2 MB.")).toBeInTheDocument();
    expect(backend.fetch).not.toHaveBeenCalled();
  });
});

describe("buildChange", () => {
  const draft = {
    display_name: " Acme ",
    colors: SETTINGS.colors,
    chatbot_name: "Bot",
    welcome_message: "Hi",
    tagline: "  ",
    languages: ["en" as const],
    default_language: "en" as const,
    logoPreview: null,
  };

  it("trims texts and sends an empty tagline as null", () => {
    const change = buildChange(SETTINGS, { ...draft, logo_object_key: undefined }, ["branding"]);
    expect(change.display_name).toBe("Acme");
    expect(change.tagline).toBeNull();
  });

  it("sends logo_object_key only when the logo was changed or removed", () => {
    expect(buildChange(SETTINGS, { ...draft, logo_object_key: "k" }, ["branding"])).toHaveProperty(
      "logo_object_key",
      "k",
    );
    expect(buildChange(SETTINGS, { ...draft, logo_object_key: null }, ["branding"])).toHaveProperty(
      "logo_object_key",
      null,
    );
  });
});
