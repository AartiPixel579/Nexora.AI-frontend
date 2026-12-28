"use client";

/**
 * Branding history (backend B12): every saved version, who saved it and when. Owners and admins
 * can look at any version and make it live again: only the live marker moves (decision 0011
 * update), no version is added or deleted, so they can always switch back.
 */
import { useState } from "react";

import { Pagination } from "@/components/Pagination";
import { PAGE_SIZE, type TenantSettings } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useRollbackSettings, useSettingsHistory, useSettingsVersion } from "@/lib/settings";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, Card, FormMessage, Spinner } from "../ui";
import { ChatPreview } from "./ChatPreview";

export function BrandingHistory({
  currentVersion,
  onRestored,
}: {
  currentVersion: number;
  onRestored: (from: number, saved: TenantSettings) => void;
}) {
  const [page, setPage] = useState(1);
  const [viewing, setViewing] = useState<number | null>(null);
  const [restoring, setRestoring] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const history = useSettingsHistory(page);
  const rollback = useRollbackSettings();

  async function restore() {
    if (restoring === null) return;
    setError(null);
    try {
      const saved = await rollback.mutateAsync(restoring);
      onRestored(restoring, saved);
      setViewing(null);
    } catch (caught) {
      setError(errorMessage(caught));
    }
    setRestoring(null);
  }

  return (
    <Card title="History">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600">
          Every save is kept. Look at any version and make it live again if you need to. Nothing is
          added or deleted, so you can always switch back.
        </p>
        {error ? <FormMessage kind="error">{error}</FormMessage> : null}
        {history.isPending ? <Spinner /> : null}
        {history.isError ? (
          <FormMessage kind="error">{errorMessage(history.error)}</FormMessage>
        ) : null}
        {history.data ? (
          <>
            <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200">
              {history.data.items.map((item) => {
                const current = item.version === currentVersion;
                return (
                  <li
                    key={item.version}
                    aria-label={`Version ${item.version}`}
                    className="flex flex-col gap-2 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="font-medium">
                          Version {item.version}
                          {current ? (
                            <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                              Live
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-slate-600">
                          {formatDate(item.created_at)}
                          {item.created_by ? ` · by ${item.created_by.name}` : ""}
                          {item.restored_from ? ` · back to version ${item.restored_from}` : ""}
                        </p>
                        {item.change_note ? (
                          <p className="text-xs text-slate-500">{item.change_note}</p>
                        ) : null}
                      </div>
                      <Button
                        variant="secondary"
                        onClick={() => setViewing(viewing === item.version ? null : item.version)}
                      >
                        {viewing === item.version ? "Hide" : "View"}
                      </Button>
                      {!current ? (
                        <Button onClick={() => setRestoring(item.version)}>Make live</Button>
                      ) : null}
                    </div>
                    {viewing === item.version ? <VersionPreview version={item.version} /> : null}
                  </li>
                );
              })}
            </ul>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={history.data.total}
              onChange={setPage}
            />
          </>
        ) : null}
      </div>

      {restoring !== null ? (
        <ConfirmDialog
          title={`Make version ${restoring} live?`}
          confirmLabel="Make live"
          busy={rollback.isPending}
          onConfirm={() => void restore()}
          onCancel={() => setRestoring(null)}
        >
          Your chatbot will look like version {restoring} again, at once (website and chat). Nothing
          is deleted: you can make version {currentVersion} live again any time.
        </ConfirmDialog>
      ) : null}
    </Card>
  );
}

function VersionPreview({ version }: { version: number }) {
  const detail = useSettingsVersion(version);
  if (detail.isPending) return <Spinner />;
  if (detail.isError) return <FormMessage kind="error">{errorMessage(detail.error)}</FormMessage>;
  const settings = detail.data.settings;
  return (
    <div className="flex flex-col gap-4 rounded-md bg-slate-50 p-3 sm:flex-row">
      <dl className="grid flex-1 grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="font-medium">Company name</dt>
        <dd>{settings.display_name}</dd>
        <dt className="font-medium">Assistant name</dt>
        <dd>{settings.chatbot_name}</dd>
        <dt className="font-medium">Welcome message</dt>
        <dd>{settings.welcome_message}</dd>
        <dt className="font-medium">Subtitle</dt>
        <dd>{settings.tagline || "—"}</dd>
        <dt className="font-medium">Languages</dt>
        <dd>
          {settings.languages.join(", ")} (default {settings.default_language})
        </dd>
      </dl>
      <ChatPreview
        branding={{
          display_name: settings.display_name,
          chatbot_name: settings.chatbot_name,
          welcome_message: settings.welcome_message,
          tagline: settings.tagline,
          colors: settings.colors,
          logoUrl: settings.avatar === "logo" ? settings.logo_url : null,
        }}
      />
    </div>
  );
}
