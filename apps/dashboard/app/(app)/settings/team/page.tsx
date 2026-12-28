"use client";

/** Settings > Team (B10): owners and admins add teammates, change roles and deactivate them,
 * and (decision 0035) manage the query types that handed-over chats are sorted into. */
import Link from "next/link";
import { useState } from "react";

import { Pagination } from "@/components/Pagination";
import { AddTeammateForm } from "@/components/team/AddTeammateForm";
import { QueryTypes } from "@/components/team/QueryTypes";
import { TeamList } from "@/components/team/TeamList";
import { Button, Card, FormMessage, PageHeader, Spinner } from "@/components/ui";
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
      <PageHeader
        title={can("manageQueryTypes") ? "Team and query types" : "Team"}
        description={
          can("manageQueryTypes")
            ? "Who can sign in, what they can do, and who answers which kind of question."
            : "Who can sign in and what they can do."
        }
        actions={
          !adding ? (
            <Button
              onClick={() => {
                setAdded(null);
                setAdding(true);
              }}
            >
              Add teammate
            </Button>
          ) : null
        }
      />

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

      {can("manageQueryTypes") ? <QueryTypes /> : null}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-nx-ink dark:text-white">Team</h2>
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
      </div>

      {team.isPending ? <Spinner /> : null}
      {team.isError ? <FormMessage kind="error">{errorMessage(team.error)}</FormMessage> : null}
      {team.data ? (
        <>
          <TeamList users={team.data.items} />
          <Pagination page={page} pageSize={PAGE_SIZE} total={team.data.total} onChange={setPage} />
        </>
      ) : null}

      <Card title="Roles">
        {can("manageRoles") ? (
          <p className="mb-4 text-sm text-nx-muted dark:text-[#9fc0c8]">
            These are the defaults. Change what each role can do, or add your own roles, in{" "}
            <Link
              href="/settings/roles"
              className="font-semibold text-nx-teal underline dark:text-nx-cyan"
            >
              Roles and permissions
            </Link>
            .
          </p>
        ) : null}
        <dl className="grid gap-3 text-sm sm:grid-cols-[11rem_1fr]">
          {ROLES.filter((item) => shownRoles.includes(item.role)).map((item) => (
            <div key={item.role} className="contents">
              <dt className="font-semibold text-nx-ink dark:text-white">{item.label}</dt>
              <dd className="text-nx-muted dark:text-[#9fc0c8]">{item.can}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}
