"use client";

/** First-time setup after signing up (F02): 1. branding, 2. languages (while shown). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { BrandingForm, LANGUAGES_SHOWN } from "@/components/branding/BrandingForm";
import { Card, FormMessage, Spinner } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { useTenantSettings } from "@/lib/settings";
import { useCanEditSettings } from "@/lib/use-can-edit-settings";

const ALL_STEPS = [
  { title: "Your brand", description: "How the chat widget looks on your website." },
  { title: "Languages", description: "Which languages your chatbot speaks." },
] as const;
const STEPS = LANGUAGES_SHOWN ? ALL_STEPS : ALL_STEPS.slice(0, 1);

export default function OnboardingPage() {
  const settings = useTenantSettings();
  const canEdit = useCanEditSettings();
  const router = useRouter();
  const [step, setStep] = useState(0);

  if (settings.isPending) return <Spinner />;
  if (settings.isError)
    return <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>;

  const last = step === STEPS.length - 1;

  return (
    <>
      <div>
        <p className="text-sm text-slate-500">
          Step {step + 1} of {STEPS.length}
        </p>
        <h1 className="text-2xl font-semibold">{STEPS[step].title}</h1>
        <p className="text-slate-600">{STEPS[step].description}</p>
      </div>
      <Card>
        <BrandingForm
          key={`${step}-${settings.data.version}`}
          settings={settings.data}
          canEdit={canEdit}
          sections={step === 0 ? ["branding"] : ["languages"]}
          submitLabel={last ? "Finish" : "Save and continue"}
          allowUnchanged
          onSaved={() => (last ? router.push("/") : setStep(step + 1))}
          onReload={() => void settings.refetch()}
        />
      </Card>
      <p className="text-sm text-slate-600">
        <Link href="/" className="text-indigo-700 hover:underline">
          Skip for now
        </Link>{" "}
        – you can change all of this later under Branding.
      </p>
    </>
  );
}
