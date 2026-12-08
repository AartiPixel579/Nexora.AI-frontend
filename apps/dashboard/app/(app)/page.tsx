"use client";

/** Dashboard home (F02): the chatbot as it looks now, and the next step to take. */
import Link from "next/link";

import { BackendStatus } from "@/components/BackendStatus";
import { ChatPreview } from "@/components/branding/ChatPreview";
import { Card, FormMessage, Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";
import { useTenantSettings } from "@/lib/settings";
import { useCanEditSettings } from "@/lib/use-can-edit-settings";

export default function HomePage() {
  const { user } = useAuth();
  const settings = useTenantSettings();
  const canEdit = useCanEditSettings();

  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome, {user?.name}</h1>
      {settings.isPending ? <Spinner /> : null}
      {settings.isError ? (
        <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>
      ) : null}
      {settings.data ? (
        <>
          {settings.data.version === 1 && canEdit ? (
            <FormMessage kind="success">
              Your chatbot still has the default look.{" "}
              <Link href="/onboarding" className="font-medium underline">
                Set up your branding
              </Link>
            </FormMessage>
          ) : null}
          <Card title="Your chatbot">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-col gap-2 text-sm text-slate-700">
                <p>
                  <span className="font-medium">{settings.data.chatbot_name}</span> for{" "}
                  {settings.data.display_name}
                </p>
                <p>Languages: {settings.data.languages.join(", ")}</p>
                <p>Settings version {settings.data.version}</p>
                <Link
                  href="/settings/branding"
                  className="font-medium text-indigo-700 hover:underline"
                >
                  {canEdit ? "Edit branding" : "View branding"}
                </Link>
              </div>
              <ChatPreview branding={{ ...settings.data, logoUrl: settings.data.logo_url }} />
            </div>
          </Card>
        </>
      ) : null}
      <div className="text-sm">
        <BackendStatus />
      </div>
    </>
  );
}
