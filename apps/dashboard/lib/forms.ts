"use client";

/**
 * Form templates (F08) on forms-service (backend B26, contract docs/openapi/forms.yaml).
 *
 * A template is the list of fields the chatbot asks for, plus the PDF/DOCX it fills in (B28).
 * Every change makes a new version; submissions already started keep the version they began
 * with. Archiving is one-way. The same login token as core works here (decision 0023).
 */
import { FORMS_PROXY_PREFIX, createFormsClient, type FormsSchemas } from "@nexora/api";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PAGE_SIZE } from "./api";
import { ApiError, unwrap } from "./errors";
import { DOCUMENT_TYPES, checkDocumentFile, type DocumentType } from "./knowledge";
import { authFetch } from "./session";
import { putToStorage } from "./upload";

// In the browser: this app's own address + /api/forms (Next.js forwards it to forms-service)
const baseUrl =
  typeof window === "undefined"
    ? FORMS_PROXY_PREFIX
    : `${window.location.origin}${FORMS_PROXY_PREFIX}`;

export const formsApi = createFormsClient(baseUrl, authFetch);

export type FormTemplate = FormsSchemas["FormTemplate"];
export type FormField = FormsSchemas["FormField"];
export type FieldType = FormsSchemas["FieldType"];
export type FieldRules = FormsSchemas["FieldRules"];
export type TemplateStatus = FormsSchemas["TemplateStatus"];

export const TEMPLATES_KEY = ["form-templates"] as const;

export const FIELD_TYPES: Record<FieldType, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
  email: "Email",
  phone: "Phone number",
  aadhaar: "Aadhaar number",
  pan: "PAN number",
  pincode: "PIN code",
  choice: "Choice (pick one)",
  boolean: "Yes / no",
};

/** These are always stored in the token vault; the server sets sensitive = true itself. */
export const ALWAYS_SENSITIVE: readonly FieldType[] = ["aadhaar", "pan"];

export type RuleName = keyof FieldRules;

/** Which rules each type allows (forms.yaml FieldRules); any other rule is a 400. */
export const RULES_BY_TYPE: Record<FieldType, readonly RuleName[]> = {
  text: ["min_length", "max_length", "pattern"],
  email: ["min_length", "max_length", "pattern"],
  phone: ["min_length", "max_length", "pattern"],
  pincode: ["min_length", "max_length", "pattern"],
  number: ["min", "max"],
  date: ["min_date", "max_date"],
  aadhaar: [],
  pan: [],
  choice: [],
  boolean: [],
};

export const RULE_LABELS: Record<RuleName, string> = {
  min_length: "Minimum length",
  max_length: "Maximum length",
  pattern: "Exact format (optional)",
  min: "Smallest number",
  max: "Largest number",
  min_date: "Earliest date",
  max_date: "Latest date",
};

/** Shown under each rule box: every rule is optional. */
export const RULE_HINTS: Record<RuleName, string> = {
  min_length: "Characters. Leave empty for no minimum.",
  max_length: "Characters. Leave empty for no maximum.",
  pattern:
    "A regular expression, e.g. ^EMP[0-9]{4}$ = EMP + 4 digits. Leave empty if any text is fine.",
  min: "Leave empty for no minimum.",
  max: "Leave empty for no maximum.",
  min_date: "Leave empty for no limit.",
  max_date: "Leave empty for no limit.",
};

const NUMBER_RULES: readonly RuleName[] = ["min_length", "max_length", "min", "max"];

/**
 * A field as the editor holds it: every input as text, plus a local id for React.
 * `keyTouched` stops the key from following the label once the admin typed a key.
 */
export type DraftField = {
  localId: string;
  key: string;
  keyTouched: boolean;
  label: string;
  type: FieldType;
  required: boolean;
  sensitive: boolean;
  prompt: string;
  help: string;
  /** One choice per line (type choice) */
  choices: string;
  rules: Partial<Record<RuleName, string>>;
};

let nextLocalId = 0;
function localId(): string {
  nextLocalId += 1;
  return `field-${nextLocalId}`;
}

/** "PAN number" -> "pan_number" (the contract's key pattern ^[a-z][a-z0-9_]*$). */
export function keyFromLabel(label: string): string {
  const key = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^[^a-z]+/, "")
    .replace(/_+$/, "");
  return key.slice(0, 50);
}

export function newDraftField(): DraftField {
  return {
    localId: localId(),
    key: "",
    keyTouched: false,
    label: "",
    type: "text",
    required: true,
    sensitive: false,
    prompt: "",
    help: "",
    choices: "",
    rules: {},
  };
}

export function toDraftField(field: FormField): DraftField {
  const rules: DraftField["rules"] = {};
  for (const [name, value] of Object.entries(field.rules ?? {})) {
    if (value !== undefined && value !== null) rules[name as RuleName] = String(value);
  }
  return {
    localId: localId(),
    key: field.key,
    keyTouched: true,
    label: field.label,
    type: field.type,
    required: field.required,
    sensitive: field.sensitive,
    prompt: field.prompt ?? "",
    help: field.help ?? "",
    choices: (field.choices ?? []).join("\n"),
    rules,
  };
}

/**
 * What the API gets for a field: only the rules its type allows, choices only for choice,
 * empty texts as null, aadhaar/pan always sensitive. Number rules are sent as numbers; text the
 * browser could not read as a number is sent as it is, so the server explains the problem.
 */
export function toFormField(draft: DraftField): FormField {
  const rules: Record<string, string | number> = {};
  for (const name of RULES_BY_TYPE[draft.type]) {
    const raw = draft.rules[name]?.trim();
    if (!raw) continue;
    const asNumber = Number(raw);
    rules[name] = NUMBER_RULES.includes(name) && !Number.isNaN(asNumber) ? asNumber : raw;
  }
  const field: FormField = {
    key: draft.key.trim(),
    label: draft.label.trim(),
    type: draft.type,
    required: draft.required,
    sensitive: ALWAYS_SENSITIVE.includes(draft.type) || draft.sensitive,
    prompt: draft.prompt.trim() || null,
    help: draft.help.trim() || null,
    choices:
      draft.type === "choice"
        ? draft.choices
            .split("\n")
            .map((choice) => choice.trim())
            .filter(Boolean)
        : null,
  };
  if (Object.keys(rules).length > 0) field.rules = rules as FieldRules;
  return field;
}

// ---------------------------------------------------------------- reading

export type TemplateFilter = TemplateStatus | "all";

export const FILTER_LABELS: Record<TemplateFilter, string> = {
  active: "Active",
  archived: "Archived",
  all: "All",
};

export function useTemplates(filter: TemplateFilter, page: number) {
  return useQuery({
    queryKey: [...TEMPLATES_KEY, "list", filter, page],
    queryFn: async () =>
      unwrap(
        await formsApi.GET("/v1/forms/templates", {
          params: {
            query: {
              ...(filter === "all" ? {} : { status: filter }),
              page,
              page_size: PAGE_SIZE,
            },
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}

export function useTemplate(id: string | null) {
  return useQuery({
    queryKey: [...TEMPLATES_KEY, "one", id],
    queryFn: async () =>
      unwrap(
        await formsApi.GET("/v1/forms/templates/{id}", {
          params: { path: { id: id as string } },
        }),
      ),
    enabled: id !== null,
  });
}

/** A short-lived link to the uploaded PDF/DOCX (owners and admins). */
export async function documentLink(id: string): Promise<string> {
  const link = unwrap(
    await formsApi.GET("/v1/forms/templates/{id}/document", { params: { path: { id } } }),
  );
  return link.download_url;
}

// ---------------------------------------------------------------- changing

/** Upload the template's PDF/DOCX to file storage; returns the object_key for the API. */
export async function uploadTemplateDocument(file: File): Promise<string> {
  const problem = checkDocumentFile(file);
  if (problem) throw new ApiError(400, "validation_error", problem);
  const link = unwrap(
    await formsApi.POST("/v1/forms/templates/upload-url", {
      body: {
        file_name: file.name,
        content_type: file.type as DocumentType,
        size_bytes: file.size,
      },
    }),
  );
  await putToStorage(link.upload_url, file);
  return link.object_key;
}

export { DOCUMENT_TYPES };

export type TemplateInput = {
  name: string;
  description: string;
  fields: DraftField[];
  /** A new document to upload (null: keep the current one, or none) */
  file: File | null;
};

function useRefreshTemplates() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: TEMPLATES_KEY });
}

export function useSaveTemplate() {
  const refresh = useRefreshTemplates();
  return useMutation({
    mutationFn: async ({ id, input }: { id: string | null; input: TemplateInput }) => {
      const documentKey = input.file ? await uploadTemplateDocument(input.file) : undefined;
      const body = {
        name: input.name.trim(),
        description: input.description.trim() || null,
        fields: input.fields.map(toFormField),
        ...(documentKey ? { document_object_key: documentKey } : {}),
      };
      if (id === null) {
        return unwrap(await formsApi.POST("/v1/forms/templates", { body }));
      }
      return unwrap(
        await formsApi.PATCH("/v1/forms/templates/{id}", { params: { path: { id } }, body }),
      );
    },
    onSuccess: refresh,
  });
}

export function useArchiveTemplate() {
  const refresh = useRefreshTemplates();
  return useMutation({
    mutationFn: async (id: string) => {
      const result = await formsApi.DELETE("/v1/forms/templates/{id}", {
        params: { path: { id } },
      });
      if (!result.response.ok) unwrap(result);
    },
    onSettled: refresh,
  });
}
