"use client";

/**
 * "Conversations by day" (mockup, backend decision 0038): one bar per day, one series, so
 * no legend. Hover or focus a day for its numbers; the same numbers are in a table for
 * screen readers. Thin bars with rounded tops on a quiet baseline (dataviz rules).
 */
import { useState } from "react";

import { formatNumber } from "@/lib/analytics";
import type { DayCount as Day } from "@/lib/api";

const HEIGHT = 150;
const PLOT_TOP = 8;
const PLOT_BOTTOM = 0;

function dayLabel(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

/** A round top for the axis: 0-4 -> 4, 7 -> 10, 23 -> 25, 140 -> 150. */
export function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / (step / 2)) * (step / 2);
}

export function DailyChart({ days }: { days: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (days.length === 0) return null;
  const top = niceMax(Math.max(...days.map((day) => day.conversations)));
  const width = Math.max(days.length * 22, 320);
  const slot = width / days.length;
  const bar = Math.min(Math.max(slot - 2, 2), 18);
  const plot = HEIGHT - PLOT_TOP - PLOT_BOTTOM;
  const y = (value: number) => PLOT_TOP + plot - (value / top) * plot;
  const labelEvery = Math.ceil(days.length / 8);
  const shown = hover === null ? null : days[hover];

  return (
    <div className="relative">
      <p className="mb-1 h-5 text-xs text-nx-muted dark:text-[#9fc0c8]" aria-live="polite">
        {shown
          ? `${dayLabel(shown.date)}: ${formatNumber(shown.conversations)} conversations · ${formatNumber(shown.messages)} messages · ${formatNumber(shown.unanswered_questions)} unanswered`
          : `Hover a day to see its numbers. Highest: ${formatNumber(Math.max(...days.map((day) => day.conversations)))} conversations.`}
      </p>
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="h-36 w-full"
        aria-hidden="true"
        onMouseLeave={() => setHover(null)}
      >
        {[0, top / 2, top].map((tick) => (
          <line
            key={tick}
            x1={0}
            x2={width}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-nx-line dark:stroke-nx-line-dark"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {days.map((day, index) => {
          const x = index * slot + (slot - bar) / 2;
          const height = Math.max(y(0) - y(day.conversations), day.conversations > 0 ? 2 : 0);
          const radius = Math.min(4, bar / 2, height);
          return (
            <g key={day.date} onMouseEnter={() => setHover(index)}>
              {/* The hit area is the whole day column, bigger than the bar */}
              <rect x={index * slot} y={0} width={slot} height={HEIGHT} fill="transparent" />
              {height > 0 ? (
                <path
                  d={`M${x},${y(0)} V${y(0) - height + radius} Q${x},${y(0) - height} ${x + radius},${y(0) - height} H${x + bar - radius} Q${x + bar},${y(0) - height} ${x + bar},${y(0) - height + radius} V${y(0)} Z`}
                  className={
                    hover === index
                      ? "fill-nx-teal-dark dark:fill-[#7fe6ec]"
                      : "fill-nx-teal dark:fill-nx-cyan"
                  }
                />
              ) : null}
            </g>
          );
        })}
      </svg>
      <div
        aria-hidden="true"
        className="relative mt-1 h-4 text-[10px] text-nx-muted dark:text-[#9fc0c8]"
      >
        {days.map((day, index) =>
          index % labelEvery === 0 ? (
            <span
              key={day.date}
              className="absolute -translate-x-1/2 whitespace-nowrap"
              style={{ left: `${((index + 0.5) / days.length) * 100}%` }}
            >
              {dayLabel(day.date)}
            </span>
          ) : null,
        )}
      </div>
      <span
        aria-hidden="true"
        className="absolute top-6 right-0 text-[10px] text-nx-muted dark:text-[#9fc0c8]"
      >
        {formatNumber(top)}
      </span>
      <table className="sr-only">
        <caption>Conversations by day</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Conversations</th>
            <th scope="col">Messages</th>
            <th scope="col">Unanswered</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <th scope="row">{dayLabel(day.date)}</th>
              <td>{day.conversations}</td>
              <td>{day.messages}</td>
              <td>{day.unanswered_questions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
