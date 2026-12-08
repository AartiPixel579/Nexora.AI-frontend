"use client";

/** Settings > Branding (F02): change the branding and languages at any time. */
import { useState } from "react";

import { BrandingForm } from "@/components/branding/BrandingForm";
import { Card, FormMessage, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useTenantSettings } from "@/lib/settings";
import { useCanEditSettings } from "@/lib/use-can-edit-settings";

export default function BrandingSettingsPage() {
  const settings = useTenantSettings();
  const canEdit = useCanEditSettings();
  const [savedVersion, setSavedVersion] = useState<number | null>(null);

  if (settings.isPending) return <Spinner />;
  if (settings.isError)
    return <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>;

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Branding</h1>
        <p className="text-slate-600">
          How your chatbot looks and which languages it speaks. Every save is kept as a version.
        </p>
      </div>
      {savedVersion === settings.data.version ? (
        <FormMessage kind="success">Saved (version {savedVersion}).</FormMessage>
      ) : null}
      <Card>
        <BrandingForm
          key={settings.data.version}
          settings={settings.data}
          canEdit={canEdit}
          sections={["branding", "languages"]}
          onSaved={(saved) => setSavedVersion(saved.version)}
          onReload={() => void settings.refetch()}
        />
      </Card>
    </>
  );
}
