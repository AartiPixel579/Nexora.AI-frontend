"use client";

/**
 * Knowledge > Settings (decision 0011, from the BRD): how websites are read (0025) and whether
 * visitors see the sources under answers (0032). They moved here from Branding because they
 * are about knowledge, not looks. Owner, admin and knowledge editors can look; only the owner
 * changes them (the backend checks the same).
 */
import { KnowledgeTabs } from "@/components/knowledge/KnowledgeTabs";
import { ShowSourcesForm } from "@/components/knowledge/ShowSourcesForm";
import { WebsiteReadingForm } from "@/components/knowledge/WebsiteReadingForm";
import { Card, FormMessage, PageHeader, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";
import { useTenantSettings } from "@/lib/settings";
import { useFlash } from "@/lib/use-flash";

export default function KnowledgeSettingsPage() {
  const can = usePermissions();
  if (!can("viewKnowledgeSettings")) {
    return <FormMessage kind="error">Knowledge settings are managed by the owner.</FormMessage>;
  }
  return <KnowledgeSettings />;
}

function KnowledgeSettings() {
  const settings = useTenantSettings();
  const can = usePermissions();
  const [savedVersion, setSavedVersion] = useFlash<number>();

  return (
    <>
      <PageHeader
        title="Knowledge"
        description="How your assistant reads websites and what visitors see about its sources."
      />
      <KnowledgeTabs />
      {settings.isPending ? <Spinner /> : null}
      {settings.isError ? (
        <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>
      ) : null}
      {settings.data ? (
        <>
          {savedVersion === settings.data.version ? (
            <FormMessage kind="success">Saved (version {savedVersion}).</FormMessage>
          ) : null}
          <Card>
            <WebsiteReadingForm
              key={`reading-${settings.data.version}`}
              settings={settings.data}
              canEdit={can("editWebsiteReading")}
              onSaved={(saved) => setSavedVersion(saved.version)}
              onReload={() => void settings.refetch()}
            />
          </Card>
          <Card>
            <ShowSourcesForm
              key={`sources-${settings.data.version}`}
              settings={settings.data}
              canEdit={can("editShowSources")}
              onSaved={(saved) => setSavedVersion(saved.version)}
              onReload={() => void settings.refetch()}
            />
          </Card>
        </>
      ) : null}
    </>
  );
}
