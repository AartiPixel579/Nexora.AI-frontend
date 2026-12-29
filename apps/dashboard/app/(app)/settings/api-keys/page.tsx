"use client";

/**
 * Install (F03; was "API keys", decision 0010), as in the redesign mockup: "Add to your
 * website" in three steps (websites, code, check), and "Developer keys" where owners and
 * admins create, rotate and revoke every key.
 */
import { useState } from "react";

import { ApiKeyList } from "@/components/api-keys/ApiKeyList";
import { CreateKeyForm } from "@/components/api-keys/CreateKeyForm";
import { SecretOnce } from "@/components/api-keys/SecretOnce";
import { Pagination } from "@/components/Pagination";
import { WebsiteInstall } from "@/components/api-keys/WebsiteInstall";
import { Button, Card, FormMessage, PageHeader, Segmented, Spinner } from "@/components/ui";
import { PAGE_SIZE, type ApiKeyWithSecret } from "@/lib/api";
import { useApiKeys } from "@/lib/api-keys";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";
import { useTenantSettings } from "@/lib/settings";

export default function ApiKeysPage() {
  const can = usePermissions();
  if (!can("manageApiKeys")) {
    return <FormMessage kind="error">Only an owner or admin can manage API keys.</FormMessage>;
  }
  return <Install />;
}

type Tab = "website" | "developer";

function Install() {
  const [tab, setTab] = useState<Tab>("website");
  const settings = useTenantSettings();
  const bot = settings.data?.chatbot_name || "the chat";
  return (
    <>
      <PageHeader
        title="Install"
        description={`Put ${bot} on your website in three steps. Developers can also connect your servers with a secret key.`}
      />
      <Segmented
        label="Install"
        value={tab}
        options={[
          { value: "website", label: "Add to your website" },
          { value: "developer", label: "Developer keys" },
        ]}
        onChange={setTab}
      />
      {tab === "website" ? <WebsiteInstall bot={bot} /> : <ApiKeys />}
    </>
  );
}

function ApiKeys() {
  const [page, setPage] = useState(1);
  const [includeRevoked, setIncludeRevoked] = useState(false);
  const [creating, setCreating] = useState(false);
  // The full key from create/rotate: kept only in memory until "I have saved it"
  const [secret, setSecret] = useState<ApiKeyWithSecret | null>(null);
  const keys = useApiKeys({ page, includeRevoked });

  function showSecret(created: ApiKeyWithSecret) {
    setCreating(false);
    setSecret(created);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
          Secret keys (sk_) connect your own servers. The website key (pk_) is made in &quot;Add to
          your website&quot;.
        </p>
        {!creating && !secret ? (
          <Button className="shrink-0" onClick={() => setCreating(true)}>
            New secret key
          </Button>
        ) : null}
      </div>

      {secret ? <SecretOnce created={secret} onDone={() => setSecret(null)} /> : null}

      {creating ? (
        <Card title="New secret key">
          <CreateKeyForm onCreated={showSecret} onCancel={() => setCreating(false)} />
        </Card>
      ) : null}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={includeRevoked}
          onChange={(event) => {
            setIncludeRevoked(event.target.checked);
            setPage(1);
          }}
        />
        Show revoked and rotated keys
      </label>

      {keys.isPending ? <Spinner /> : null}
      {keys.isError ? <FormMessage kind="error">{errorMessage(keys.error)}</FormMessage> : null}
      {keys.data ? (
        <>
          <ApiKeyList keys={keys.data.items} onRotated={showSecret} />
          <Pagination page={page} pageSize={PAGE_SIZE} total={keys.data.total} onChange={setPage} />
        </>
      ) : null}
    </>
  );
}
