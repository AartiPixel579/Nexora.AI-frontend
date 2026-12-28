"use client";

/**
 * Analytics (F11, backend B31), as in the redesign mockup: the period at the top right, six
 * totals in one row, conversations by day (backend 0038), the unanswered questions, and the
 * plan at the bottom.
 */
import { useId, useState } from "react";

import { DailyChart } from "@/components/analytics/DailyChart";
import { SummaryTiles } from "@/components/analytics/SummaryTiles";
import { UnansweredList } from "@/components/analytics/UnansweredList";
import { UsageMeter } from "@/components/analytics/UsageMeter";
import { Pagination } from "@/components/Pagination";
import { Card, FormMessage, PageHeader, Spinner } from "@/components/ui";
import {
  PERIODS,
  periodRange,
  useDaily,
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
  const can = usePermissions();
  const periodId = useId();
  const [name, setName] = useState<PeriodName>("this_month");
  // The range is fixed when chosen (not recomputed each render), so the queries stay the same
  const [period, setPeriod] = useState<Period>(() => periodRange("this_month", new Date()));
  const [page, setPage] = useState(1);
  const usage = useUsage();
  const summary = useSummary(period);
  const unanswered = useUnansweredQuestions(period, page);
  const daily = useDaily(period);

  function choose(next: PeriodName) {
    setName(next);
    setPeriod(periodRange(next, new Date()));
    setPage(1);
  }

  return (
    <>
      <PageHeader
        title="Analytics"
        description="How your chatbot is used, and what it couldn't answer yet."
        actions={
          <div className="flex items-center gap-2 text-sm">
            <label htmlFor={periodId} className="font-semibold">
              Period
            </label>
            <select
              id={periodId}
              value={name}
              onChange={(event) => choose(event.target.value as PeriodName)}
              className="min-h-10 rounded-[10px] border border-nx-field bg-white px-3 py-2 dark:border-[#2a4b55] dark:bg-nx-navy"
            >
              {(Object.keys(PERIODS) as PeriodName[]).map((value) => (
                <option key={value} value={value}>
                  {PERIODS[value]}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {summary.isPending ? <Spinner /> : null}
      {summary.isError ? (
        <FormMessage kind="error">{errorMessage(summary.error)}</FormMessage>
      ) : null}
      {summary.data ? <SummaryTiles summary={summary.data} /> : null}

      <Card title="Conversations by day">
        {daily.isPending ? <Spinner /> : null}
        {daily.isError ? <FormMessage kind="error">{errorMessage(daily.error)}</FormMessage> : null}
        {daily.data ? <DailyChart days={daily.data.items} /> : null}
      </Card>

      <Card title="Unanswered questions">
        {unanswered.isPending ? <Spinner /> : null}
        {unanswered.isError ? (
          <FormMessage kind="error">{errorMessage(unanswered.error)}</FormMessage>
        ) : null}
        {unanswered.data ? (
          <div className="flex flex-col gap-2">
            <UnansweredList
              questions={unanswered.data.items}
              canAdd={can("editSources")}
              canWrite={can("writeAnswers")}
            />
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={unanswered.data.total}
              onChange={setPage}
            />
          </div>
        ) : null}
      </Card>

      <Card title="Plan">
        {usage.isPending ? <Spinner /> : null}
        {usage.isError ? <FormMessage kind="error">{errorMessage(usage.error)}</FormMessage> : null}
        {usage.data ? <UsageMeter usage={usage.data} now={new Date()} /> : null}
      </Card>
    </>
  );
}
