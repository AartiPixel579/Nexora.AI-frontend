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
import { useId, useMemo, useState, type FormEvent, type ReactNode } from "react";

import type { Language, TenantSettings, UpdateTenantSettings } from "@/lib/api";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import { deriveColors, textContrastPasses, themeOf, type Theme } from "@/lib/brand-colors";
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

/** "Advanced colours": the three worked out from the brand colour and theme (0014) */
const ADVANCED_LABELS = {
  secondary: "Message bubble colour",
  background: "Background colour",
  text: "Text colour",
} as const;

/** What "Reset to defaults" puts back in the form (the backend's defaults; nothing is saved
 * until "Save and publish"). The company name and logo stay. */
const DEFAULT_GREETING = {
  chatbot_name: "Assistant",
  welcome_message: "Hi! How can I help you today?",
  tagline: "",
  suggested_questions: [] as string[],
};
const DEFAULT_BRAND = "#4F46E5";

export const MAX_SUGGESTED = 3;

type Draft = {
  display_name: string;
  colors: TenantSettings["colors"];
  chatbot_name: string;
  welcome_message: string;
  tagline: string;
  /** Up to 3 chips under the welcome message (backend decision 0036) */
  suggested_questions: string[];
  languages: Language[];
  /** "" while no language is ticked (the form then cannot be saved) */
  default_language: Language | "";
  /** undefined = keep the saved logo; null = remove it; a key = the newly uploaded one */
  logo_object_key: string | null | undefined;
  logoPreview: string | null;
  /** The chat's picture (backend 0039): the mascot keeps the saved logo for later */
  avatar: "mascot" | "logo";
};

function draftFrom(settings: TenantSettings): Draft {
  return {
    display_name: settings.display_name,
    colors: { ...settings.colors },
    chatbot_name: settings.chatbot_name,
    welcome_message: settings.welcome_message,
    tagline: settings.tagline ?? "",
    suggested_questions: [...(settings.suggested_questions ?? [])],
    languages: [...settings.languages],
    default_language: settings.default_language,
    logo_object_key: undefined,
    logoPreview: settings.logo_url,
    avatar: settings.avatar ?? (settings.logo_url ? "logo" : "mascot"),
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
    change.suggested_questions = draft.suggested_questions
      .map((question) => question.trim())
      .filter(Boolean);
    if (draft.logo_object_key !== undefined) change.logo_object_key = draft.logo_object_key;
    // Only when chosen differently (backend 0039); a saved logo is never removed by it
    if (draft.avatar !== draftFrom(settings).avatar) change.avatar = draft.avatar;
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
  /** Settings > Branding: "Reset to defaults" (puts them in the form; saved on publish) */
  allowReset?: boolean;
};

export function BrandingForm({
  settings,
  canEdit,
  sections,
  submitLabel = "Save",
  onSaved,
  onReload,
  allowUnchanged = false,
  allowReset = false,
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
    const questions = draft.suggested_questions.map((question) => question.trim().toLowerCase());
    if (new Set(questions).size !== questions.length) problems.push("suggested_questions");
    if (draft.avatar === "logo" && !draft.logoPreview) problems.push("avatar");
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

  /** Brand colour or theme changed: the other colours follow (0014) */
  function setLook(brand: string, theme: Theme) {
    set(
      "colors",
      HEX_COLOR.test(brand) ? deriveColors(brand, theme) : { ...draft.colors, primary: brand },
    );
  }

  function resetToDefaults() {
    setDraft((current) => ({
      ...current,
      ...DEFAULT_GREETING,
      colors: deriveColors(DEFAULT_BRAND, "light"),
    }));
  }

  const theme = themeOf(draft.colors);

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
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-sm font-medium text-slate-700 dark:text-[#cfe0e5]">
                    Chat picture
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["mascot", "Nexora.ai mascot"],
                        ["logo", "Upload a picture"],
                      ] as const
                    ).map(([value, label]) => (
                      <label
                        key={value}
                        className={`flex cursor-pointer items-center gap-2 rounded-[10px] px-3.5 py-2 text-sm ${
                          draft.avatar === value
                            ? "border-[1.5px] border-nx-teal bg-nx-tint dark:border-nx-cyan dark:bg-nx-cyan/8"
                            : "border border-nx-field dark:border-[#2a4b55]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="chat-picture"
                          value={value}
                          checked={draft.avatar === value}
                          disabled={disabled}
                          onChange={() => set("avatar", value)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {draft.avatar === "logo" ? (
                    <>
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
                      {!draft.logoPreview ? (
                        <p className="text-sm text-amber-800 dark:text-amber-300">
                          Choose a picture to upload, or use the Nexora.ai mascot.
                        </p>
                      ) : null}
                    </>
                  ) : draft.logoPreview ? (
                    <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                      Your uploaded picture is kept: choose &quot;Upload a picture&quot; to use it
                      again without uploading.
                    </p>
                  ) : null}
                  {fieldErrors.logo_object_key || fieldErrors.avatar ? (
                    <p className="text-sm text-red-700">
                      {fieldErrors.logo_object_key ?? fieldErrors.avatar}
                    </p>
                  ) : null}
                </fieldset>
              </Section>
              <Section title="Look" hint="The colours of the chat window on your website.">
                <ColorField
                  label="Brand colour"
                  value={draft.colors.primary}
                  disabled={disabled}
                  error={fieldErrors["colors.primary"]}
                  onChange={(value) => setLook(value, theme ?? "light")}
                />
                <fieldset className="flex flex-col gap-1.5">
                  <legend className="mb-1.5 text-[13px] font-semibold text-nx-ink dark:text-[#dceaee]">
                    Theme
                  </legend>
                  <div className="flex gap-2">
                    {(["light", "dark"] as const).map((option) => (
                      <label
                        key={option}
                        className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border px-4 text-sm font-semibold ${
                          theme === option
                            ? "border-nx-teal bg-nx-tint text-nx-teal dark:border-nx-cyan dark:bg-[#16424d] dark:text-nx-cyan"
                            : "border-nx-field text-nx-ink dark:border-[#2a4b55] dark:text-[#e6f0f3]"
                        }`}
                      >
                        <input
                          type="radio"
                          name="theme"
                          className="sr-only"
                          checked={theme === option}
                          disabled={disabled}
                          onChange={() => setLook(draft.colors.primary, option)}
                        />
                        {option === "light" ? "Light" : "Dark"}
                      </label>
                    ))}
                  </div>
                  {theme === null ? (
                    <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                      Your own colours (changed under Advanced colours).
                    </p>
                  ) : null}
                </fieldset>
                {Object.values(draft.colors).every((color) => HEX_COLOR.test(color)) ? (
                  textContrastPasses(draft.colors) ? (
                    <p className="text-sm text-green-700 dark:text-green-300">
                      ✓ Text contrast passes
                    </p>
                  ) : (
                    <p className="text-sm text-amber-800 dark:text-amber-300">
                      Text may be hard to read on this background. Choose the other theme or change
                      the colours.
                    </p>
                  )
                ) : null}
                <details className="rounded-xl border border-nx-line px-4 py-3 dark:border-nx-line-dark">
                  <summary className="cursor-pointer text-sm font-semibold text-nx-ink dark:text-white">
                    Advanced colours: bubble, background, text
                  </summary>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {(Object.keys(ADVANCED_LABELS) as (keyof typeof ADVANCED_LABELS)[]).map(
                      (key) => (
                        <ColorField
                          key={key}
                          label={ADVANCED_LABELS[key]}
                          value={draft.colors[key]}
                          disabled={disabled}
                          error={fieldErrors[`colors.${key}`]}
                          onChange={(value) => set("colors", { ...draft.colors, [key]: value })}
                        />
                      ),
                    )}
                  </div>
                </details>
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
                <SuggestedQuestions
                  questions={draft.suggested_questions}
                  disabled={disabled}
                  error={fieldErrors.suggested_questions}
                  onChange={(questions) => set("suggested_questions", questions)}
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
              toggle
              branding={{
                display_name: draft.display_name,
                chatbot_name: draft.chatbot_name,
                welcome_message: draft.welcome_message,
                tagline: draft.tagline || null,
                suggested_questions: draft.suggested_questions.filter((item) => item.trim()),
                colors: draft.colors,
                logoUrl: draft.avatar === "logo" ? draft.logoPreview : null,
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
          {allowReset ? (
            <Button variant="secondary" onClick={resetToDefaults} disabled={update.isPending}>
              Reset to defaults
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

/** Branding > Greeting > Suggested questions (backend decision 0036): up to 3 chips. */
function SuggestedQuestions({
  questions,
  disabled,
  error,
  onChange,
}: {
  questions: string[];
  disabled: boolean;
  error?: string;
  onChange: (questions: string[]) => void;
}) {
  const [next, setNext] = useState("");
  const inputId = useId();
  const text = next.trim();
  const duplicate = questions.some((item) => item.trim().toLowerCase() === text.toLowerCase());
  const canAdd = text !== "" && !duplicate && questions.length < MAX_SUGGESTED;

  function add() {
    if (!canAdd) return;
    onChange([...questions, text]);
    setNext("");
  }

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold text-nx-ink dark:text-[#dceaee]"
      >
        Suggested questions{" "}
        <span className="font-normal text-nx-muted dark:text-[#9fc0c8]">
          Up to {MAX_SUGGESTED}, shown under the welcome
        </span>
      </label>
      {questions.length > 0 ? (
        <ul aria-label="Suggested questions" className="flex flex-wrap gap-2">
          {questions.map((question, index) => (
            <li
              key={`${question}-${index}`}
              className="flex items-center gap-1 rounded-full border border-nx-field bg-nx-page py-1 pr-1 pl-3 text-sm dark:border-[#2a4b55] dark:bg-[#0d222a]"
            >
              {question}
              {!disabled ? (
                <button
                  type="button"
                  aria-label={`Remove "${question}"`}
                  onClick={() => onChange(questions.filter((_, at) => at !== index))}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-nx-muted hover:bg-white hover:text-nx-ink dark:hover:bg-white/10"
                >
                  ×
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {!disabled && questions.length < MAX_SUGGESTED ? (
        <div className="flex gap-2">
          <input
            id={inputId}
            value={next}
            maxLength={100}
            placeholder="For example: What does it cost?"
            onChange={(event) => setNext(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault(); // add the question, do not submit the form
                add();
              }
            }}
            className="min-h-11 flex-1 rounded-[10px] border border-nx-field bg-white px-3 py-2.5 text-sm text-nx-ink focus:border-nx-teal focus:ring-2 focus:ring-nx-teal/25 focus:outline-none dark:border-[#2a4b55] dark:bg-nx-navy dark:text-[#e6f0f3]"
          />
          <Button variant="secondary" onClick={add} disabled={!canAdd}>
            + Add question
          </Button>
        </div>
      ) : null}
      {duplicate && text ? (
        <p className="text-sm text-amber-800 dark:text-amber-300">
          This question is already there.
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
    </div>
  );
}
