"use client";

/** Install (F03; was "API keys", decision 0010): owners and admins create, rotate and revoke
 * keys, and copy the website code. */
import { useState } from "react";

import { ApiKeyList } from "@/components/api-keys/ApiKeyList";
import { CreateKeyForm } from "@/components/api-keys/CreateKeyForm";
import { SecretOnce } from "@/components/api-keys/SecretOnce";
import { Pagination } from "@/components/Pagination";
import { Button, Card, FormMessage, Spinner } from "@/components/ui";
import { PAGE_SIZE, type ApiKeyWithSecret } from "@/lib/api";
import { useApiKeys } from "@/lib/api-keys";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";

export default function ApiKeysPage() {
  const can = usePermissions();
  if (!can("manageApiKeys")) {
    return <FormMessage kind="error">Only an owner or admin can manage API keys.</FormMessage>;
  }
  return <ApiKeys />;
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
      <div className="flex items-start justify-between gap-4">
        <div>
          {/* "Install" in the menu and here (decision 0010); the page is restyled in part 3 */}
          <h1 className="text-[30px] leading-tight font-semibold">Install</h1>
          <p className="mt-1.5 text-[15px] text-slate-600">
            Put the chat on your website with a publishable key; secret keys connect your own
            servers.
          </p>
        </div>
        {!creating && !secret ? (
          <Button className="shrink-0" onClick={() => setCreating(true)}>
            Create key
          </Button>
        ) : null}
      </div>

      {secret ? <SecretOnce created={secret} onDone={() => setSecret(null)} /> : null}

      {creating ? (
        <Card title="New API key">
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
