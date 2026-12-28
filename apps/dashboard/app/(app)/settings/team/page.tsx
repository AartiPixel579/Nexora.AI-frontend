"use client";

/** Settings > Team (B10): owners and admins add teammates, change roles and deactivate them,
 * and (decision 0035) manage the query types that handed-over chats are sorted into. */
import { useState } from "react";

import { Pagination } from "@/components/Pagination";
import { AddTeammateForm } from "@/components/team/AddTeammateForm";
import { QueryTypes } from "@/components/team/QueryTypes";
import { TeamList } from "@/components/team/TeamList";
import { Button, Card, FormMessage, Spinner } from "@/components/ui";
import { PAGE_SIZE } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";
import { useAuth } from "@/lib/auth";
import { ROLES, rolesYouCanGive, useTeam } from "@/lib/team";
import { useFlash } from "@/lib/use-flash";

export default function TeamPage() {
  const can = usePermissions();
  if (!can("manageTeam")) {
    return <FormMessage kind="error">Only an owner or admin can manage the team.</FormMessage>;
  }
  return <Team />;
}

function Team() {
  const can = usePermissions();
  const [page, setPage] = useState(1);
  const [showDeactivated, setShowDeactivated] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useFlash<string>();
  const team = useTeam({ page, showDeactivated });
  const { user } = useAuth();
  // Hidden roles (decision 0031) are not explained either; the owner role always is
  const shownRoles = rolesYouCanGive("owner", user?.hidden_features);

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Team</h1>
          <p className="text-slate-600">
            Everyone who can log in to this dashboard. Each role decides what a person may do.
          </p>
        </div>
        {!adding ? (
          <Button
            className="shrink-0"
            onClick={() => {
              setAdded(null);
              setAdding(true);
            }}
          >
            Add teammate
          </Button>
        ) : null}
      </div>

      {added ? (
        <FormMessage kind="success">
          {added} was added. Give them their email and first password to log in.
        </FormMessage>
      ) : null}

      {adding ? (
        <Card title="New teammate">
          <AddTeammateForm
            onAdded={(name) => {
              setAdding(false);
              setAdded(name);
            }}
            onCancel={() => setAdding(false)}
          />
        </Card>
      ) : null}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={showDeactivated}
          onChange={(event) => {
            setShowDeactivated(event.target.checked);
            setPage(1);
          }}
        />
        Show deactivated teammates
      </label>

      {team.isPending ? <Spinner /> : null}
      {team.isError ? <FormMessage kind="error">{errorMessage(team.error)}</FormMessage> : null}
      {team.data ? (
        <>
          <TeamList users={team.data.items} />
          <Pagination page={page} pageSize={PAGE_SIZE} total={team.data.total} onChange={setPage} />
        </>
      ) : null}

      {can("manageQueryTypes") ? <QueryTypes /> : null}

      <Card title="What each role can do">
        <dl className="grid gap-3 text-sm sm:grid-cols-[10rem_1fr]">
          {ROLES.filter((item) => shownRoles.includes(item.role)).map((item) => (
            <div key={item.role} className="contents">
              <dt className="font-medium">{item.label}</dt>
              <dd className="text-slate-600">{item.can}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}
