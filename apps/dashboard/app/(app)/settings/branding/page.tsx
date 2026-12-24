"use client";

/** Settings > Branding (F02): change the branding and languages at any time. */

import { BrandingForm, LANGUAGES_SHOWN } from "@/components/branding/BrandingForm";
import { BrandingHistory } from "@/components/branding/BrandingHistory";
import { ShowSourcesForm } from "@/components/branding/ShowSourcesForm";
import { WebsiteReadingForm } from "@/components/branding/WebsiteReadingForm";
import { Card, FormMessage, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useTenantSettings } from "@/lib/settings";
import { usePermissions } from "@/lib/roles";
import { useCanEditSettings } from "@/lib/use-can-edit-settings";
import { useFlash } from "@/lib/use-flash";

export default function BrandingSettingsPage() {
  const can = usePermissions();
  if (!can("viewBranding")) {
    return <FormMessage kind="error">Branding is managed by the owner and admins.</FormMessage>;
  }
  return <BrandingSettings />;
}

function BrandingSettings() {
  const settings = useTenantSettings();
  const canEdit = useCanEditSettings();
  const can = usePermissions();
  const [savedVersion, setSavedVersion] = useFlash<number>();
  const [restored, setRestored] = useFlash<string>();

  if (settings.isPending) return <Spinner />;
  if (settings.isError)
    return <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>;

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Branding</h1>
        <p className="text-slate-600">
          How your chatbot looks{LANGUAGES_SHOWN ? " and which languages it speaks" : ""}. Every
          save is kept as a version.
        </p>
      </div>
      {savedVersion === settings.data.version ? (
        <FormMessage kind="success">Saved (version {savedVersion}).</FormMessage>
      ) : null}
      {restored ? <FormMessage kind="success">{restored}</FormMessage> : null}
      <Card>
        <BrandingForm
          key={settings.data.version}
          settings={settings.data}
          canEdit={canEdit}
          sections={LANGUAGES_SHOWN ? ["branding", "languages"] : ["branding"]}
          onSaved={(saved) => setSavedVersion(saved.version)}
          onReload={() => void settings.refetch()}
        />
      </Card>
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
      {canEdit ? (
        <BrandingHistory
          currentVersion={settings.data.version}
          onRestored={(from) => setRestored(`Version ${from} is live again.`)}
        />
      ) : null}
    </>
  );
}
