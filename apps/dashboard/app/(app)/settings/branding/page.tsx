"use client";

/**
 * Settings > Branding (F02): how the assistant looks on the company's website. Website reading
 * and sources in the chat moved to Knowledge > Settings (decision 0011, from the BRD).
 */

import { BrandingForm, LANGUAGES_SHOWN } from "@/components/branding/BrandingForm";
import { BrandingHistory } from "@/components/branding/BrandingHistory";
import { Card, FormMessage, PageHeader, Spinner } from "@/components/ui";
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
  const [savedVersion, setSavedVersion] = useFlash<number>();
  const [restored, setRestored] = useFlash<string>();

  if (settings.isPending) return <Spinner />;
  if (settings.isError)
    return <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>;

  return (
    <>
      <PageHeader
        title="Branding"
        description={`How your assistant looks on your website${
          LANGUAGES_SHOWN ? " and which languages it speaks" : ""
        }. Every save is kept as a version you can go back to.`}
      />
      {savedVersion === settings.data.version ? (
        <FormMessage kind="success">Published (version {savedVersion}).</FormMessage>
      ) : null}
      {restored ? <FormMessage kind="success">{restored}</FormMessage> : null}
      <Card>
        <BrandingForm
          key={settings.data.version}
          settings={settings.data}
          canEdit={canEdit}
          sections={LANGUAGES_SHOWN ? ["branding", "languages"] : ["branding"]}
          submitLabel="Save and publish"
          allowReset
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
