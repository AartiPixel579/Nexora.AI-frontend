"use client";

/**
 * One field of a form template (F08): what the chatbot asks for, its type and its checks.
 * Only the rules the type allows are shown (forms.yaml FieldRules); aadhaar and pan are
 * always sensitive. Errors come from the API by position: "fields.<index>.<attribute>".
 */
import { useId } from "react";

import type { FieldErrors } from "@/lib/errors";
import {
  ALWAYS_SENSITIVE,
  FIELD_TYPES,
  RULES_BY_TYPE,
  RULE_HINTS,
  RULE_LABELS,
  keyFromLabel,
  type DraftField,
  type FieldType,
  type RuleName,
} from "@/lib/forms";

import { Button, TextField } from "../ui";

const DATE_RULES: readonly RuleName[] = ["min_date", "max_date"];
const NUMBER_RULES: readonly RuleName[] = ["min_length", "max_length", "min", "max"];

type Props = {
  field: DraftField;
  index: number;
  count: number;
  errors: FieldErrors;
  readOnly: boolean;
  onChange: (field: DraftField) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
};

export function FieldEditor({
  field,
  index,
  count,
  errors,
  readOnly,
  onChange,
  onMove,
  onRemove,
}: Props) {
  const typeId = useId();
  const choicesId = useId();
  const prefix = `fields.${index}.`;
  const error = (name: string) => errors[`${prefix}${name}`];
  const alwaysSensitive = ALWAYS_SENSITIVE.includes(field.type);
  const title = field.label.trim() || `Field ${index + 1}`;

  function set(changes: Partial<DraftField>) {
    onChange({ ...field, ...changes });
  }

  function setLabel(label: string) {
    set(field.keyTouched ? { label } : { label, key: keyFromLabel(label) });
  }

  function setType(type: FieldType) {
    set({ type, sensitive: ALWAYS_SENSITIVE.includes(type) ? true : field.sensitive });
  }

  function setRule(name: RuleName, value: string) {
    set({ rules: { ...field.rules, [name]: value } });
  }

  return (
    <fieldset
      aria-label={title}
      className="flex flex-col gap-3 rounded-lg border border-slate-200 p-4"
      disabled={readOnly}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium text-slate-900">
          {index + 1}. {title}
        </h3>
        {readOnly ? null : (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              aria-label={`Move ${title} up`}
              disabled={index === 0}
              onClick={() => onMove(index - 1)}
            >
              ↑
            </Button>
            <Button
              variant="secondary"
              aria-label={`Move ${title} down`}
              disabled={index === count - 1}
              onClick={() => onMove(index + 1)}
            >
              ↓
            </Button>
            <Button
              variant="secondary"
              aria-label={`Remove ${title}`}
              disabled={count === 1}
              onClick={onRemove}
            >
              Remove
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <TextField
          label="Label"
          value={field.label}
          error={error("label")}
          onChange={(event) => setLabel(event.target.value)}
        />
        <TextField
          label="Key"
          value={field.key}
          error={error("key")}
          hint="Same name as the placeholder in your document"
          onChange={(event) => set({ key: event.target.value, keyTouched: true })}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={typeId} className="text-sm font-medium text-slate-700">
            Type
          </label>
          <select
            id={typeId}
            value={field.type}
            onChange={(event) => setType(event.target.value as FieldType)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          >
            {(Object.keys(FIELD_TYPES) as FieldType[]).map((type) => (
              <option key={type} value={type}>
                {FIELD_TYPES[type]}
              </option>
            ))}
          </select>
          {error("type") ? <p className="text-sm text-red-700">{error("type")}</p> : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={field.required}
            onChange={(event) => set({ required: event.target.checked })}
          />
          Required
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={alwaysSensitive || field.sensitive}
            disabled={alwaysSensitive}
            onChange={(event) => set({ sensitive: event.target.checked })}
          />
          Sensitive (stored encrypted, shown masked)
        </label>
        {alwaysSensitive ? (
          <span className="text-xs text-slate-500">
            Aadhaar and PAN numbers are always sensitive.
          </span>
        ) : null}
      </div>
      {error("sensitive") ? <p className="text-sm text-red-700">{error("sensitive")}</p> : null}

      {field.type === "choice" ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={choicesId} className="text-sm font-medium text-slate-700">
            Choices (one per line)
          </label>
          <textarea
            id={choicesId}
            rows={3}
            value={field.choices}
            aria-invalid={error("choices") ? true : undefined}
            onChange={(event) => set({ choices: event.target.value })}
            className={`rounded-md border px-3 py-2 text-sm disabled:bg-slate-100 ${
              error("choices") ? "border-red-500" : "border-slate-300"
            }`}
          />
          {error("choices") ? <p className="text-sm text-red-700">{error("choices")}</p> : null}
        </div>
      ) : null}

      {RULES_BY_TYPE[field.type].length > 0 ? (
        <div className="grid gap-3 md:grid-cols-3">
          {RULES_BY_TYPE[field.type].map((name) => (
            <TextField
              key={name}
              label={RULE_LABELS[name]}
              hint={RULE_HINTS[name]}
              type={
                DATE_RULES.includes(name) ? "date" : NUMBER_RULES.includes(name) ? "number" : "text"
              }
              value={field.rules[name] ?? ""}
              error={error(`rules.${name}`)}
              onChange={(event) => setRule(name, event.target.value)}
            />
          ))}
        </div>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        <TextField
          label="How the bot asks (optional)"
          value={field.prompt}
          error={error("prompt")}
          placeholder={field.label ? `What is your ${field.label.toLowerCase()}?` : ""}
          onChange={(event) => set({ prompt: event.target.value })}
        />
        <TextField
          label="Help when an answer is wrong (optional)"
          value={field.help}
          error={error("help")}
          onChange={(event) => set({ help: event.target.value })}
        />
      </div>
    </fieldset>
  );
}
