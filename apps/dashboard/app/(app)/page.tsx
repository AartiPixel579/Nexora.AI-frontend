"use client";

/** Dashboard home (F02): futuristic AI command center, live widget preview, and next steps. */
import Link from "next/link";

import { BackendStatus } from "@/components/BackendStatus";
import { NexoraBot } from "@/components/NexoraBot";
import { ChatPreview } from "@/components/branding/ChatPreview";
import { Card, FormMessage, Spinner } from "@/components/ui";
import { useApiKeys } from "@/lib/api-keys";
import { useAuth } from "@/lib/auth";
import { useCandidateCount } from "@/lib/candidates";
import { errorMessage } from "@/lib/errors";
import { useSourceCount } from "@/lib/knowledge";
import { usePermissions, type Permission } from "@/lib/roles";
import { useTenantSettings } from "@/lib/settings";
import { useCanEditSettings } from "@/lib/use-can-edit-settings";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Connect Knowledge",
    description: "Add websites, PDFs, or DOCX files and approve what your AI can cite.",
    href: "/knowledge",
    needs: "viewSources",
  },
  {
    step: "02",
    title: "Brand & Review",
    description: "Customize your widget's look and name.",
    href: "/settings/branding",
    needs: "viewBranding",
  },
  {
    step: "03",
    title: "Deploy Anywhere",
    description: "Generate a publishable key and drop the live widget onto your site.",
    href: "/settings/api-keys",
    needs: "manageApiKeys",
  },
] as const satisfies readonly {
  step: string;
  title: string;
  description: string;
  href: string;
  needs: Permission | null;
}[];

export default function HomePage() {
  const { user } = useAuth();
  const settings = useTenantSettings();
  const canEdit = useCanEditSettings();
  const can = usePermissions();
  // Only the steps this role can open (the backend would refuse the others anyway)
  const steps = WORKFLOW_STEPS.filter((item) => item.needs === null || can(item.needs));

  return (
    <>
      {/* Hero command banner */}
      <section className="nexora-glass animate-nexora-glow relative overflow-hidden rounded-3xl p-6 dark:border-white/20 sm:p-8">
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          <div className="flex max-w-xl flex-col gap-3">
            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-50 px-3.5 py-1 text-xs font-medium text-cyan-800 dark:border-cyan-300/30 dark:bg-white/8 dark:text-cyan-100">
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-300"
                fill="currentColor"
              >
                <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
              </svg>
              AI Command Center
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              Welcome,{" "}
              <span className="bg-gradient-to-r from-cyan-600 via-sky-600 to-purple-600 bg-clip-text text-transparent dark:from-cyan-300 dark:via-sky-400 dark:to-purple-400">
                {user?.name}
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              Monitor your AI assistant, keep knowledge sources verified, and customize the live
              chat experience for {user?.tenant.name ?? "your company"}.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {can("viewBranding") ? (
                <Link
                  href="/settings/branding"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-400 via-sky-500 to-purple-500 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(34,211,238,0.35),0_0_18px_rgba(168,85,247,0.28)] transition-all hover:brightness-110"
                >
                  {canEdit ? "Customize Assistant" : "View Assistant"}
                  <span aria-hidden="true">→</span>
                </Link>
              ) : null}
              {can("viewConversations") ? (
                <Link
                  href="/conversations"
                  className="inline-flex items-center rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:border-slate-400 dark:border-white/20 dark:bg-white/8 dark:text-slate-100 dark:backdrop-blur-md dark:hover:border-cyan-400/45 dark:hover:bg-white/12"
                >
                  View Conversations
                </Link>
              ) : null}
            </div>
          </div>

          <div className="shrink-0">
            <NexoraBot
              compact
              bubbleText={
                settings.data?.chatbot_name
                  ? `${settings.data.chatbot_name} online`
                  : "Hi! Can I help?"
              }
              subText={settings.data ? `v${settings.data.version} active` : "Ready"}
            />
          </div>
        </div>
      </section>

      {settings.isPending ? <Spinner /> : null}
      {settings.isError ? (
        <FormMessage kind="error">{errorMessage(settings.error)}</FormMessage>
      ) : null}
      {settings.data && can("viewBranding") ? (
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
              <div className="flex flex-col gap-3 text-sm text-slate-600 dark:text-slate-300">
                <p className="text-base text-slate-900 dark:text-slate-100">
                  <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                    {settings.data.chatbot_name}
                  </span>{" "}
                  for {settings.data.display_name}
                </p>
                <div className="flex flex-wrap gap-2">
                  {settings.data.languages.map((lang) => (
                    <span
                      key={lang}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-700 dark:border-white/15 dark:bg-white/8 dark:text-slate-200"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Languages: {settings.data.languages.join(", ")} · Settings version{" "}
                  {settings.data.version}
                </p>
                <Link
                  href="/settings/branding"
                  className="w-fit font-medium text-cyan-700 hover:underline dark:text-cyan-300 dark:hover:text-cyan-200"
                >
                  {canEdit ? "Edit branding" : "View branding"} →
                </Link>
              </div>
              <ChatPreview branding={{ ...settings.data, logoUrl: settings.data.logo_url }} />
            </div>
          </Card>
        </>
      ) : null}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <SourcesCard />
        <LearnedAnswersCard />
        <ApiKeysCard />
      </div>

      {/* Step-by-step workflow strip */}
      {steps.length > 0 ? (
        <section className="nexora-glass rounded-2xl p-6 dark:border-white/18">
          <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              How Nexora Works
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              From knowledge to a live AI widget
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((item) => (
              <Link
                key={item.step}
                href={item.href}
                className="group relative flex flex-col gap-2 rounded-xl border border-slate-200 bg-white/70 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-400/45 dark:border-white/15 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400/30 to-purple-500/30 font-mono text-xs font-semibold text-cyan-800 ring-1 ring-cyan-300/40 dark:text-cyan-200">
                  {item.step}
                </span>
                <h3 className="text-sm font-semibold text-slate-900 group-hover:text-cyan-700 dark:text-white dark:group-hover:text-cyan-200">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.description}
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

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
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          <span className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
            {ready.data ?? "…"}
          </span>{" "}
          ready ·{" "}
          <span className="text-lg font-semibold text-cyan-700 dark:text-cyan-300">
            {pending.data ?? "…"}
          </span>{" "}
          waiting for review
        </p>
        <Link
          href="/knowledge"
          className="text-sm font-medium text-cyan-700 hover:underline dark:text-cyan-300"
        >
          {pending.data && can("reviewSources") ? "Review sources" : "Manage sources"} →
        </Link>
      </div>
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
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          <span className="text-lg font-semibold text-cyan-700 dark:text-cyan-300">
            {pending.data ?? "…"}
          </span>{" "}
          {pending.data === 1 ? "answer" : "answers"} from agents waiting for review
        </p>
        <Link
          href="/knowledge/candidates"
          className="text-sm font-medium text-cyan-700 hover:underline dark:text-cyan-300"
        >
          Review learned answers →
        </Link>
      </div>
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
      <div className="flex flex-col gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          {total === undefined ? (
            "…"
          ) : (
            <>
              <span className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">
                {total}
              </span>{" "}
              active {total === 1 ? "key" : "keys"}
            </>
          )}
        </p>
        <Link
          href="/settings/api-keys"
          className="text-sm font-medium text-cyan-700 hover:underline dark:text-cyan-300"
        >
          {total === 0 ? "Create your first key" : "Manage keys"} →
        </Link>
      </div>
    </Card>
  );
}
