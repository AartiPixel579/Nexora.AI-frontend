"use client";

/** Dashboard home (F02): the chatbot as it looks now, and the next step to take. */
import Link from "next/link";

import { BackendStatus } from "@/components/BackendStatus";
import { ChatPreview } from "@/components/branding/ChatPreview";
import { Card, FormMessage, Spinner } from "@/components/ui";
import { useApiKeys } from "@/lib/api-keys";
import { useAuth } from "@/lib/auth";
import { useCandidateCount } from "@/lib/candidates";
import { errorMessage } from "@/lib/errors";
import { useSourceCount } from "@/lib/knowledge";
import { usePermissions } from "@/lib/roles";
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
      <div className="grid gap-6 sm:grid-cols-2">
        <SourcesCard />
        <LearnedAnswersCard />
        <ApiKeysCard />
      </div>
      <div className="text-sm">
        <BackendStatus />
      </div>
    </>
  );
}

/** "3 ready, 1 waiting for review" with a link (F03). */
function SourcesCard() {
  const can = usePermissions();
  const allowed = can("viewSources");
  const ready = useSourceCount("ready", allowed);
  const pending = useSourceCount("pending", allowed);
  if (!allowed) return null;
  return (
    <Card title="Knowledge">
      <p className="text-sm text-slate-700">
        {ready.data ?? "…"} ready · {pending.data ?? "…"} waiting for review
      </p>
      <Link href="/knowledge" className="text-sm font-medium text-indigo-700 hover:underline">
        {pending.data && can("reviewSources") ? "Review sources" : "Manage sources"}
      </Link>
    </Card>
  );
}

/** "2 answers waiting for review" with a link (F07); reviewers only. */
function LearnedAnswersCard() {
  const can = usePermissions();
  const allowed = can("reviewCandidates");
  const pending = useCandidateCount("pending", allowed);
  if (!allowed) return null;
  return (
    <Card title="Learned answers">
      <p className="text-sm text-slate-700">
        {pending.data ?? "…"} {pending.data === 1 ? "answer" : "answers"} from agents waiting for
        review
      </p>
      <Link
        href="/knowledge/candidates"
        className="text-sm font-medium text-indigo-700 hover:underline"
      >
        Review learned answers
      </Link>
    </Card>
  );
}

/** "2 active keys" with a link (F03); owners and admins only. */
function ApiKeysCard() {
  const can = usePermissions();
  if (!can("manageApiKeys")) return null;
  return <ApiKeysSummary />;
}

function ApiKeysSummary() {
  const keys = useApiKeys({ page: 1, includeRevoked: false });
  const total = keys.data?.total;
  return (
    <Card title="API keys">
      <p className="text-sm text-slate-700">
        {total === undefined ? "…" : `${total} active ${total === 1 ? "key" : "keys"}`}
      </p>
      <Link
        href="/settings/api-keys"
        className="text-sm font-medium text-indigo-700 hover:underline"
      >
        {total === 0 ? "Create your first key" : "Manage keys"}
      </Link>
    </Card>
  );
}
