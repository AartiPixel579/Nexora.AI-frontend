"use client";

/**
 * Create or change a form template (F08): name, the PDF/DOCX it fills in, and its fields.
 * Saving a change makes a new version (submissions already started keep theirs). Archived
 * templates and roles other than owner/admin only see it (read only).
 */
import { useId, useState, type FormEvent } from "react";

import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import {
  DOCUMENT_TYPES,
  documentLink,
  newDraftField,
  toDraftField,
  useArchiveTemplate,
  useSaveTemplate,
  type DraftField,
  type FormTemplate,
} from "@/lib/forms";
import { checkDocumentFile } from "@/lib/knowledge";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage, TextField } from "../ui";
import { FieldEditor } from "./FieldEditor";

const ARCHIVED_CONFLICT =
  "This template was archived in the meantime, so it can no longer be changed.";
const UPLOAD_FIELDS = ["document_object_key", "file_name", "content_type", "size_bytes"];

type Props = {
  /** null: a new template */
  template: FormTemplate | null;
  canManage: boolean;
  onSaved: (template: FormTemplate, created: boolean) => void;
  onArchived: (template: FormTemplate) => void;
  onBack: () => void;
};

export function TemplateEditor({ template, canManage, onSaved, onArchived, onBack }: Props) {
  const fileId = useId();
  const descriptionId = useId();
  const [name, setName] = useState(template?.name ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [fields, setFields] = useState<DraftField[]>(() =>
    template ? template.fields.map(toDraftField) : [newDraftField()],
  );
  const [file, setFile] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const save = useSaveTemplate();
  const archive = useArchiveTemplate();

  const archived = template?.status === "archived";
  const readOnly = !canManage || archived;
  const documentError = UPLOAD_FIELDS.map((field) => fieldErrors[field]).find(Boolean);

  /** Field errors are by position: after adding, moving or removing they no longer fit. */
  function changeList(next: DraftField[]) {
    setFields(next);
    setFieldErrors({});
  }

  function move(from: number, to: number) {
    const next = [...fields];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    changeList(next);
  }

  function chooseFile(chosen: File | undefined) {
    setError(null);
    if (!chosen) return;
    const problem = checkDocumentFile(chosen);
    if (problem) {
      setFile(null);
      setError(problem);
      return;
    }
    setFile(chosen);
  }

  async function openDocument() {
    if (!template) return;
    setError(null);
    try {
      window.open(await documentLink(template.id), "_blank", "noopener");
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    try {
      const saved = await save.mutateAsync({
        id: template?.id ?? null,
        input: { name, description, fields, file },
      });
      setFile(null);
      onSaved(saved, template === null);
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
        setError(caught.fields.fields_errors ?? "Some fields need fixing; see the messages below.");
      } else {
        setError(errorMessage(caught, { conflict: ARCHIVED_CONFLICT }));
      }
    }
  }

  async function onArchive() {
    if (!template) return;
    try {
      await archive.mutateAsync(template.id);
      setConfirmArchive(false);
      onArchived(template);
    } catch (caught) {
      setConfirmArchive(false);
      setError(errorMessage(caught, { conflict: "This template is already archived." }));
    }
  }

  const heading = template ? template.name : "New form template";
  const ready = name.trim() !== "" && fields.length > 0;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate aria-label={heading}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{heading}</h2>
          {template ? (
            <p className="text-sm text-slate-600">
              Version {template.version}
              {archived ? " · Archived (read only)" : ""}
            </p>
          ) : null}
        </div>
        <Button variant="secondary" onClick={onBack}>
          Back to the list
        </Button>
      </div>

      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <fieldset disabled={readOnly} className="flex flex-col gap-4">
        <TextField
          label="Name"
          value={name}
          error={fieldErrors.name}
          maxLength={200}
          onChange={(event) => setName(event.target.value)}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor={descriptionId} className="text-sm font-medium text-slate-700">
            Description (optional)
          </label>
          <textarea
            id={descriptionId}
            rows={2}
            maxLength={1000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
          />
          {fieldErrors.description ? (
            <p className="text-sm text-red-700">{fieldErrors.description}</p>
          ) : null}
        </div>
      </fieldset>

      <section className="flex flex-col gap-2">
        <h3 className="font-medium">Document to fill in</h3>
        <p className="text-sm text-slate-600">
          {template?.document_file_name
            ? `Current: ${template.document_file_name}`
            : "No document yet."}{" "}
          {template?.document_file_name && canManage ? (
            <button type="button" className="text-indigo-700 underline" onClick={openDocument}>
              View document
            </button>
          ) : null}
        </p>
        {readOnly ? null : (
          <div className="flex flex-col gap-1">
            <label htmlFor={fileId} className="text-sm font-medium text-slate-700">
              {template?.document_file_name ? "Replace with (PDF or DOCX)" : "PDF or DOCX"}
            </label>
            <input
              id={fileId}
              type="file"
              accept={Object.keys(DOCUMENT_TYPES).join(",")}
              onChange={(event) => chooseFile(event.target.files?.[0])}
              className="text-sm"
            />
            {file ? (
              <p className="text-xs text-slate-600">Uploaded when you save: {file.name}</p>
            ) : null}
            {documentError ? <p className="text-sm text-red-700">{documentError}</p> : null}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-medium">Fields ({fields.length})</h3>
        {fields.map((field, index) => (
          <FieldEditor
            key={field.localId}
            field={field}
            index={index}
            count={fields.length}
            errors={fieldErrors}
            readOnly={readOnly}
            onChange={(changed) =>
              setFields(fields.map((item) => (item.localId === changed.localId ? changed : item)))
            }
            onMove={(to) => move(index, to)}
            onRemove={() => changeList(fields.filter((item) => item.localId !== field.localId))}
          />
        ))}
        {readOnly ? null : (
          <div>
            <Button
              variant="secondary"
              disabled={fields.length >= 100}
              onClick={() => changeList([...fields, newDraftField()])}
            >
              Add field
            </Button>
          </div>
        )}
      </section>

      {readOnly ? null : (
        <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4">
          <div className="flex gap-2">
            <Button type="submit" disabled={!ready || save.isPending}>
              {save.isPending ? "Saving…" : template ? "Save as new version" : "Create template"}
            </Button>
          </div>
          {template ? (
            <Button variant="danger" onClick={() => setConfirmArchive(true)}>
              Archive
            </Button>
          ) : null}
        </div>
      )}

      {confirmArchive && template ? (
        <ConfirmDialog
          title={`Archive "${template.name}"?`}
          confirmLabel="Archive template"
          danger
          busy={archive.isPending}
          onConfirm={onArchive}
          onCancel={() => setConfirmArchive(false)}
        >
          The chatbot stops offering this form. Forms people already started can still be finished.
          This cannot be undone.
        </ConfirmDialog>
      ) : null}
    </form>
  );
}
