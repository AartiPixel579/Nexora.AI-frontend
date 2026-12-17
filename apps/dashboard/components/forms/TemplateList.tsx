/** The form templates as a list (F08): name, version, fields, document, status. */
import { formatDate } from "@/lib/format";
import type { FormTemplate } from "@/lib/forms";

import { Button } from "../ui";

type Props = {
  templates: FormTemplate[];
  canManage: boolean;
  onOpen: (template: FormTemplate) => void;
};

export function TemplateList({ templates, canManage, onOpen }: Props) {
  if (templates.length === 0) {
    return <p className="text-sm text-slate-600">No form templates here yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-slate-200">
      {templates.map((template) => {
        const editable = canManage && template.status === "active";
        return (
          <li
            key={template.id}
            aria-label={template.name}
            className="flex items-center justify-between gap-4 py-3"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-slate-900">{template.name}</span>
                {template.status === "archived" ? (
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs text-slate-700">
                    Archived
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-slate-600">
                Version {template.version} · {template.fields.length}{" "}
                {template.fields.length === 1 ? "field" : "fields"} ·{" "}
                {template.document_file_name ?? "No document"} · Changed{" "}
                {formatDate(template.updated_at)}
              </p>
            </div>
            <Button variant="secondary" onClick={() => onOpen(template)}>
              {editable ? "Edit" : "View"}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
