"use client";

/**
 * Form templates (F08, backend B26): the forms the chatbot can fill in with a visitor.
 * Everyone may look; owners and admins create, change and archive them.
 */
import { useId, useState } from "react";

import { TemplateEditor } from "@/components/forms/TemplateEditor";
import { TemplateList } from "@/components/forms/TemplateList";
import { Pagination } from "@/components/Pagination";
import { Button, Card, FormMessage, Spinner } from "@/components/ui";
import { PAGE_SIZE } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import {
  FILTER_LABELS,
  useTemplate,
  useTemplates,
  type FormTemplate,
  type TemplateFilter,
} from "@/lib/forms";
import { usePermissions } from "@/lib/roles";
import { useFlash } from "@/lib/use-flash";

/** What the page shows: the list, a new template, or one template (by id). */
type View = { kind: "list" } | { kind: "new" } | { kind: "open"; id: string };

export default function FormsPage() {
  const can = usePermissions();
  if (!can("viewForms")) {
    return <FormMessage kind="error">Your role has no access to form templates.</FormMessage>;
  }
  return <Forms canManage={can("manageForms")} />;
}

function Forms({ canManage }: { canManage: boolean }) {
  const filterId = useId();
  const [view, setView] = useState<View>({ kind: "list" });
  const [filter, setFilter] = useState<TemplateFilter>("active");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useFlash<string>();
  const templates = useTemplates(filter, page);
  const opened = useTemplate(view.kind === "open" ? view.id : null);

  function backToList(message: string | null = null) {
    setNotice(message);
    setView({ kind: "list" });
  }

  function saved(template: FormTemplate, created: boolean) {
    backToList(
      created
        ? `"${template.name}" was created (version ${template.version}).`
        : `"${template.name}" was saved as version ${template.version}.`,
    );
  }

  const editor = (template: FormTemplate | null) => (
    <TemplateEditor
      // a fresh editor for each template and each version
      key={template ? `${template.id}-${template.version}` : "new"}
      template={template}
      canManage={canManage}
      onSaved={saved}
      onArchived={(archived) => backToList(`"${archived.name}" was archived.`)}
      onBack={() => backToList()}
    />
  );

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Forms</h1>
        <p className="text-slate-600">
          The forms your chatbot can fill in with a visitor, field by field, and the PDF or Word
          document it fills.
        </p>
      </div>

      {view.kind === "new" ? <Card>{editor(null)}</Card> : null}

      {view.kind === "open" ? (
        <Card>
          {opened.isPending ? <Spinner /> : null}
          {opened.isError ? (
            <div className="flex flex-col gap-3">
              <FormMessage kind="error">{errorMessage(opened.error)}</FormMessage>
              <div>
                <Button variant="secondary" onClick={() => backToList()}>
                  Back to the list
                </Button>
              </div>
            </div>
          ) : null}
          {opened.data ? editor(opened.data) : null}
        </Card>
      ) : null}

      {view.kind === "list" ? (
        <Card>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm">
              <label htmlFor={filterId} className="font-medium text-slate-700">
                Show
              </label>
              <select
                id={filterId}
                value={filter}
                onChange={(event) => {
                  setFilter(event.target.value as TemplateFilter);
                  setPage(1);
                }}
                className="rounded-md border border-slate-300 px-3 py-2"
              >
                {(Object.keys(FILTER_LABELS) as TemplateFilter[]).map((value) => (
                  <option key={value} value={value}>
                    {FILTER_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            {canManage ? (
              <Button
                onClick={() => {
                  setNotice(null);
                  setView({ kind: "new" });
                }}
              >
                New template
              </Button>
            ) : null}
          </div>

          {notice ? <FormMessage kind="success">{notice}</FormMessage> : null}
          {templates.isPending ? <Spinner /> : null}
          {templates.isError ? (
            <FormMessage kind="error">{errorMessage(templates.error)}</FormMessage>
          ) : null}
          {templates.data ? (
            <div className="flex flex-col gap-3">
              <TemplateList
                templates={templates.data.items}
                canManage={canManage}
                onOpen={(template) => {
                  setNotice(null);
                  setView({ kind: "open", id: template.id });
                }}
              />
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={templates.data.total}
                onChange={setPage}
              />
            </div>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
