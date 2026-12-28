"use client";

/**
 * The branding editor (F02), used by onboarding and by Settings > Branding.
 *
 * `sections` chooses what is shown: "branding" (name, logo, colours, texts) and/or
 * "languages". Only the shown fields are sent, always with expected_version, so two
 * people saving at the same time cannot silently overwrite each other (409).
 * Give it key={settings.version}: after a save it starts again from the new version.
 * Laid out as in the BRD (decision 0011): Identity, Look and Greeting, a preview that stays in
 * view, and one save bar that stays at the bottom while there are unsaved changes.
 * "Discard changes" puts back what is saved (the live version), without reloading the page;
 * nothing is sent, and the chatbot never saw the unsaved changes.
 */
import { useMemo, useState, type FormEvent, type ReactNode } from "react";

import type { Language, TenantSettings, UpdateTenantSettings } from "@/lib/api";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import { useUpdateSettings } from "@/lib/settings";

import { Button, FormMessage, TextField } from "../ui";
import { ChatPreview } from "./ChatPreview";
import { ColorField, HEX_COLOR } from "./ColorField";
import { LanguagesField } from "./LanguagesField";
import { LogoUpload } from "./LogoUpload";

export type BrandingSection = "branding" | "languages";

/** Branding > Languages is hidden for now (the chatbot follows the visitor's language among
 * the company's saved ones). Set to true to show the tick boxes again, in Branding and in
 * onboarding. */
export const LANGUAGES_SHOWN = false;

const COLOR_LABELS = {
  primary: "Main colour",
  secondary: "Message bubble colour",
  background: "Background colour",
  text: "Text colour",
} as const;

type Draft = {
  display_name: string;
  colors: TenantSettings["colors"];
  chatbot_name: string;
  welcome_message: string;
  tagline: string;
  languages: Language[];
  /** "" while no language is ticked (the form then cannot be saved) */
  default_language: Language | "";
  /** undefined = keep the saved logo; null = remove it; a key = the newly uploaded one */
  logo_object_key: string | null | undefined;
  logoPreview: string | null;
};

function draftFrom(settings: TenantSettings): Draft {
  return {
    display_name: settings.display_name,
    colors: { ...settings.colors },
    chatbot_name: settings.chatbot_name,
    welcome_message: settings.welcome_message,
    tagline: settings.tagline ?? "",
    languages: [...settings.languages],
    default_language: settings.default_language,
    logo_object_key: undefined,
    logoPreview: settings.logo_url,
  };
}

/** The request body: expected_version plus only the fields of the shown sections. */
export function buildChange(
  settings: TenantSettings,
  draft: Draft,
  sections: readonly BrandingSection[],
): UpdateTenantSettings {
  const change: UpdateTenantSettings = { expected_version: settings.version };
  if (sections.includes("branding")) {
    change.display_name = draft.display_name.trim();
    change.colors = draft.colors;
    change.chatbot_name = draft.chatbot_name.trim();
    change.welcome_message = draft.welcome_message.trim();
    change.tagline = draft.tagline.trim() || null;
    if (draft.logo_object_key !== undefined) change.logo_object_key = draft.logo_object_key;
  }
  if (sections.includes("languages")) {
    change.languages = draft.languages;
    if (draft.default_language) change.default_language = draft.default_language;
  }
  return change;
}

type Props = {
  settings: TenantSettings;
  canEdit: boolean;
  sections: readonly BrandingSection[];
  submitLabel?: string;
  /** Called after a successful save (e.g. onboarding goes to the next step) */
  onSaved?: (saved: TenantSettings) => void;
  /** Called when the user wants the latest version after a 409 */
  onReload?: () => void;
  /** Onboarding: "continue" also works without changes (nothing is saved then) */
  allowUnchanged?: boolean;
};

export function BrandingForm({
  settings,
  canEdit,
  sections,
  submitLabel = "Save",
  onSaved,
  onReload,
  allowUnchanged = false,
}: Props) {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(settings));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<{ message: string; conflict: boolean } | null>(null);
  const update = useUpdateSettings();

  const showBranding = sections.includes("branding");
  const showLanguages = sections.includes("languages");

  const initial = useMemo(
    () => JSON.stringify(buildChange(settings, draftFrom(settings), sections)),
    [settings, sections],
  );
  const changed = JSON.stringify(buildChange(settings, draft, sections)) !== initial;

  const problems: string[] = [];
  if (showBranding) {
    if (!draft.display_name.trim()) problems.push("display_name");
    if (!draft.chatbot_name.trim()) problems.push("chatbot_name");
    if (Object.values(draft.colors).some((color) => !HEX_COLOR.test(color)))
      problems.push("colors");
  }
  if (showLanguages) {
    if (draft.languages.length === 0) problems.push("languages");
    if (!draft.default_language || !draft.languages.includes(draft.default_language))
      problems.push("default_language");
  }

  function discard() {
    setDraft(draftFrom(settings));
    setFieldErrors({});
    setError(null);
  }

  function set<K extends keyof Draft>(field: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    if (!changed) {
      onSaved?.(settings); // onboarding with the defaults kept: nothing to save
      return;
    }
    try {
      const saved = await update.mutateAsync(buildChange(settings, draft, sections));
      onSaved?.(saved);
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      }
      setError({
        message:
          caught instanceof ApiError && caught.code === "validation_error"
            ? "Please check the highlighted fields."
            : errorMessage(caught),
        conflict: caught instanceof ApiError && caught.code === "conflict",
      });
    }
  }

  const disabled = !canEdit || update.isPending;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      {!canEdit ? (
        <FormMessage kind="error">
          Only an owner or admin can change these settings. You can look, but not edit.
        </FormMessage>
      ) : null}
      {error ? (
        <FormMessage kind="error">
          {error.message}{" "}
          {error.conflict && onReload ? (
            <button type="button" onClick={onReload} className="font-medium underline">
              Reload
            </button>
          ) : null}
        </FormMessage>
      ) : null}

      <div className="flex flex-col gap-8 lg:flex-row">
        <div className="flex flex-1 flex-col gap-5">
          {showBranding ? (
            <>
              <Section title="Identity" hint="Who visitors are talking to.">
                <TextField
                  label="Company name shown to visitors"
                  value={draft.display_name}
                  disabled={disabled}
                  maxLength={200}
                  error={fieldErrors.display_name}
                  onChange={(event) => set("display_name", event.target.value)}
                />
                <LogoUpload
                  previewUrl={draft.logoPreview}
                  disabled={disabled}
                  onUploaded={(objectKey, previewUrl) =>
                    setDraft((current) => ({
                      ...current,
                      logo_object_key: objectKey,
                      logoPreview: previewUrl,
                    }))
                  }
                  onRemove={() =>
                    setDraft((current) => ({
                      ...current,
                      logo_object_key: null,
                      logoPreview: null,
                    }))
                  }
                />
                {fieldErrors.logo_object_key ? (
                  <p className="text-sm text-red-700">{fieldErrors.logo_object_key}</p>
                ) : null}
              </Section>
              <Section title="Look" hint="The colours of the chat window on your website.">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {(Object.keys(COLOR_LABELS) as (keyof typeof COLOR_LABELS)[]).map((key) => (
                    <ColorField
                      key={key}
                      label={COLOR_LABELS[key]}
                      value={draft.colors[key]}
                      disabled={disabled}
                      error={fieldErrors[`colors.${key}`]}
                      onChange={(value) => set("colors", { ...draft.colors, [key]: value })}
                    />
                  ))}
                </div>
              </Section>
              <Section title="Greeting" hint="What visitors see when they open the chat.">
                <TextField
                  label="Assistant name"
                  value={draft.chatbot_name}
                  disabled={disabled}
                  maxLength={100}
                  error={fieldErrors.chatbot_name}
                  onChange={(event) => set("chatbot_name", event.target.value)}
                />
                <div className="flex flex-col gap-1">
                  <label htmlFor="welcome_message" className="text-sm font-medium text-slate-700">
                    Welcome message
                  </label>
                  <textarea
                    id="welcome_message"
                    rows={3}
                    value={draft.welcome_message}
                    disabled={disabled}
                    maxLength={1000}
                    onChange={(event) => set("welcome_message", event.target.value)}
                    className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                  />
                  {fieldErrors.welcome_message ? (
                    <p className="text-sm text-red-700">{fieldErrors.welcome_message}</p>
                  ) : null}
                </div>
                <TextField
                  label="Subtitle (optional)"
                  hint="A short line under the assistant name, for example: Usually replies at once"
                  value={draft.tagline}
                  disabled={disabled}
                  maxLength={200}
                  error={fieldErrors.tagline}
                  onChange={(event) => set("tagline", event.target.value)}
                />
              </Section>
            </>
          ) : null}

          {showLanguages ? (
            <LanguagesField
              languages={draft.languages}
              defaultLanguage={draft.default_language}
              disabled={disabled}
              errors={{
                languages: fieldErrors.languages,
                default_language: fieldErrors.default_language,
              }}
              onChange={(languages, defaultLanguage) =>
                setDraft((current) => ({
                  ...current,
                  languages,
                  default_language: defaultLanguage,
                }))
              }
            />
          ) : null}
        </div>

        {showBranding ? (
          <div className="lg:sticky lg:top-6 lg:w-80 lg:self-start">
            <p className="mb-3 text-sm font-semibold text-nx-ink dark:text-[#dceaee]">
              Live preview
            </p>
            <ChatPreview
              branding={{
                display_name: draft.display_name,
                chatbot_name: draft.chatbot_name,
                welcome_message: draft.welcome_message,
                tagline: draft.tagline || null,
                colors: draft.colors,
                logoUrl: draft.logoPreview,
              }}
            />
          </div>
        ) : null}
      </div>

      {canEdit ? (
        <div
          className={`flex flex-wrap items-center gap-3 ${
            changed
              ? "sticky bottom-0 z-10 -mx-6 -mb-[22px] rounded-b-2xl border-t border-nx-line bg-white/95 px-6 py-3 backdrop-blur dark:border-nx-line-dark dark:bg-nx-card-dark/95"
              : ""
          }`}
        >
          {changed ? (
            <span className="mr-auto text-sm font-semibold text-nx-ink dark:text-white">
              Unsaved changes
              <span className="ml-2 font-normal text-nx-muted dark:text-[#9fc0c8]">
                Visitors still see the saved version.
              </span>
            </span>
          ) : null}
          <Button
            type="submit"
            disabled={update.isPending || problems.length > 0 || (!changed && !allowUnchanged)}
          >
            {update.isPending ? "Saving…" : submitLabel}
          </Button>
          {changed ? (
            <Button variant="secondary" onClick={discard} disabled={update.isPending}>
              Discard changes
            </Button>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}

/** One part of the editor (Identity, Look, Greeting) with its heading. */
function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-5 border-b border-nx-line pb-6 last:border-b-0 last:pb-0 dark:border-nx-line-dark">
      <legend className="mb-4">
        <span className="font-display text-[17px] font-semibold text-nx-ink dark:text-white">
          {title}
        </span>
        <span className="mt-0.5 block text-sm text-nx-muted dark:text-[#9fc0c8]">{hint}</span>
      </legend>
      {children}
    </fieldset>
  );
}
