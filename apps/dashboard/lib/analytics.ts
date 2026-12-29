"use client";

/**
 * Analytics and plan usage (F11, backend B31 / decision 0021).
 *
 * The backend counts in calendar months in UTC (the month starts on the 1st at 00:00 UTC),
 * so the periods here are computed in UTC too: then "This month" shows exactly the numbers
 * the plan limit uses. `to` is exclusive (events before it).
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { PAGE_SIZE, api, type UsageMetric } from "./api";
import { unwrap } from "./errors";

export const ANALYTICS_KEY = ["analytics"] as const;

export const PERIODS = {
  this_month: "This month",
  last_7_days: "Last 7 days",
  last_30_days: "Last 30 days",
  last_month: "Last month",
} as const;
export type PeriodName = keyof typeof PERIODS;

export type Period = { from: string; to?: string };

const DAY_MS = 24 * 60 * 60 * 1000;

function monthStartUtc(year: number, month: number): Date {
  return new Date(Date.UTC(year, month, 1)); // Date.UTC handles month -1 (December last year)
}

/** The from/to the API gets for a period name; "now" is passed in so tests are stable. */
export function periodRange(name: PeriodName, now: Date): Period {
  const thisMonth = monthStartUtc(now.getUTCFullYear(), now.getUTCMonth());
  switch (name) {
    case "this_month":
      return { from: thisMonth.toISOString() };
    case "last_month":
      return {
        from: monthStartUtc(now.getUTCFullYear(), now.getUTCMonth() - 1).toISOString(),
        to: thisMonth.toISOString(),
      };
    case "last_7_days":
      return { from: new Date(now.getTime() - 7 * DAY_MS).toISOString() };
    case "last_30_days":
      return { from: new Date(now.getTime() - 30 * DAY_MS).toISOString() };
  }
}

/** How full a limited metric is: the meter's colour and message depend on it. */
export type UsageLevel = "unlimited" | "ok" | "warning" | "full";

export function usageLevel(metric: Pick<UsageMetric, "limit" | "used">): UsageLevel {
  if (metric.limit === null) return "unlimited";
  if (metric.used >= metric.limit) return "full";
  if (metric.used >= metric.limit * 0.8) return "warning";
  return "ok";
}

/** Whole days until the period ends (at least 0). */
export function daysUntil(iso: string, now: Date): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY_MS));
}

const NUMBER = new Intl.NumberFormat("en-US");

/** 12345 -> "12,345" (always this format, so the page shows the API's number as it is). */
export function formatNumber(value: number): string {
  return NUMBER.format(value);
}

/** Average answer time: 850 -> "850 ms", 1234 -> "1.2 s", null (no answers yet) -> "—". */
export function formatDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

/** Answer rate 0..1 -> "84%"; null (no messages) -> "—". */
export function formatRate(rate: number | null | undefined): string {
  if (rate === null || rate === undefined) return "—";
  return `${Math.round(rate * 100)}%`;
}

/**
 * The browser's UTC offset now ("+05:30", "-04:00"), for counting days as the user sees them.
 * An offset, not a name like "Asia/Calcutta": the server needs no time zone data for it
 * (backend 0038 update).
 */
export function browserUtcOffset(date: Date = new Date()): string {
  const minutes = -date.getTimezoneOffset(); // getTimezoneOffset is UTC minus local
  const sign = minutes < 0 ? "-" : "+";
  const total = Math.abs(minutes);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${sign}${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** Plan name for people: "pro" -> "Pro". */
export function planLabel(plan: string): string {
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

/** The plan's limits and what was used in the current calendar month. */
export function useUsage() {
  return useQuery({
    queryKey: [...ANALYTICS_KEY, "usage"],
    queryFn: async () => unwrap(await api.GET("/v1/usage")),
  });
}

/** Totals for a period (`enabled` false: not asked, e.g. for roles without analytics). */
export function useSummary(period: Period, enabled = true) {
  return useQuery({
    queryKey: [...ANALYTICS_KEY, "summary", period],
    queryFn: async () =>
      unwrap(await api.GET("/v1/analytics/summary", { params: { query: period } })),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Conversations, messages and unanswered questions per day (backend decision 0038). */
export function useDaily(period: Period, enabled = true) {
  const tz = browserUtcOffset();
  return useQuery({
    queryKey: [...ANALYTICS_KEY, "daily", period, tz],
    queryFn: async () =>
      unwrap(await api.GET("/v1/analytics/daily", { params: { query: { ...period, tz } } })),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** Questions the chatbot could not answer, most frequent first (already privacy-cleaned). */
export function useUnansweredQuestions(period: Period, page: number, enabled = true) {
  return useQuery({
    queryKey: [...ANALYTICS_KEY, "unanswered", period, page],
    enabled,
    queryFn: async () =>
      unwrap(
        await api.GET("/v1/analytics/unanswered-questions", {
          params: { query: { ...period, page, page_size: PAGE_SIZE } },
        }),
      ),
    placeholderData: keepPreviousData,
  });
}
