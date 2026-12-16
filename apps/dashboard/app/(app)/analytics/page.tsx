"use client";

/** Analytics (F11, backend B31): plan usage, totals for a period, unanswered questions. */
import { useId, useState } from "react";

import { SummaryTiles } from "@/components/analytics/SummaryTiles";
import { UnansweredList } from "@/components/analytics/UnansweredList";
import { UsageMeter } from "@/components/analytics/UsageMeter";
import { Pagination } from "@/components/Pagination";
import { Card, FormMessage, Spinner } from "@/components/ui";
import {
  PERIODS,
  periodRange,
  useSummary,
  useUnansweredQuestions,
  useUsage,
  type Period,
  type PeriodName,
} from "@/lib/analytics";
import { PAGE_SIZE } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";

export default function AnalyticsPage() {
  const can = usePermissions();
  if (!can("viewAnalytics")) {
    return <FormMessage kind="error">Your role has no access to analytics.</FormMessage>;
  }
  return <Analytics />;
}

function Analytics() {
  const periodId = useId();
  const [name, setName] = useState<PeriodName>("this_month");
  // The range is fixed when chosen (not recomputed each render), so the queries stay the same
  const [period, setPeriod] = useState<Period>(() => periodRange("this_month", new Date()));
  const [page, setPage] = useState(1);
  const usage = useUsage();
  const summary = useSummary(period);
  const unanswered = useUnansweredQuestions(period, page);

  function choose(next: PeriodName) {
    setName(next);
    setPeriod(periodRange(next, new Date()));
    setPage(1);
  }

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">Analytics</h1>
        <p className="text-slate-600">
          How your chatbot is used, and the questions it could not answer yet.
        </p>
      </div>

      <Card title="Plan usage this month">
        {usage.isPending ? <Spinner /> : null}
        {usage.isError ? <FormMessage kind="error">{errorMessage(usage.error)}</FormMessage> : null}
        {usage.data ? <UsageMeter usage={usage.data} now={new Date()} /> : null}
      </Card>

      <div className="flex items-center gap-2 text-sm">
        <label htmlFor={periodId} className="font-medium text-slate-700">
          Period
        </label>
        <select
          id={periodId}
          value={name}
          onChange={(event) => choose(event.target.value as PeriodName)}
          className="rounded-md border border-slate-300 px-3 py-2"
        >
          {(Object.keys(PERIODS) as PeriodName[]).map((value) => (
            <option key={value} value={value}>
              {PERIODS[value]}
            </option>
          ))}
        </select>
      </div>

      {summary.isPending ? <Spinner /> : null}
      {summary.isError ? (
        <FormMessage kind="error">{errorMessage(summary.error)}</FormMessage>
      ) : null}
      {summary.data ? <SummaryTiles summary={summary.data} /> : null}

      <Card title="Unanswered questions">
        {unanswered.isPending ? <Spinner /> : null}
        {unanswered.isError ? (
          <FormMessage kind="error">{errorMessage(unanswered.error)}</FormMessage>
        ) : null}
        {unanswered.data ? (
          <div className="flex flex-col gap-3">
            <UnansweredList questions={unanswered.data.items} />
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={unanswered.data.total}
              onChange={setPage}
            />
          </div>
        ) : null}
      </Card>
    </>
  );
}
