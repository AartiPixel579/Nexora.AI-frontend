import { describe, expect, it } from "vitest";

import {
  daysUntil,
  formatDuration,
  formatNumber,
  periodRange,
  planLabel,
  usageLevel,
} from "./analytics";

// 16 Dec 2026, 09:51 UTC (15:21 in India)
const NOW = new Date("2026-12-16T09:51:00Z");

describe("periodRange (UTC, like the backend's calendar month)", () => {
  it("this month starts on the 1st at 00:00 UTC, with no end", () => {
    expect(periodRange("this_month", NOW)).toEqual({ from: "2026-12-01T00:00:00.000Z" });
  });

  it("last month is the whole previous month (to is exclusive)", () => {
    expect(periodRange("last_month", NOW)).toEqual({
      from: "2026-11-01T00:00:00.000Z",
      to: "2026-12-01T00:00:00.000Z",
    });
  });

  it("last month in January is December of the year before", () => {
    expect(periodRange("last_month", new Date("2027-01-10T12:00:00Z"))).toEqual({
      from: "2026-12-01T00:00:00.000Z",
      to: "2027-01-01T00:00:00.000Z",
    });
  });

  it("uses the UTC month even when it is already the next day in India", () => {
    // 1 Jan 2027 at 03:00 in India is still 31 Dec 2026 (21:30) in UTC
    expect(periodRange("this_month", new Date("2026-12-31T21:30:00Z"))).toEqual({
      from: "2026-12-01T00:00:00.000Z",
    });
  });

  it("last 7 and 30 days count back from now", () => {
    expect(periodRange("last_7_days", NOW)).toEqual({ from: "2026-12-09T09:51:00.000Z" });
    expect(periodRange("last_30_days", NOW)).toEqual({ from: "2026-11-16T09:51:00.000Z" });
  });
});

describe("usageLevel", () => {
  it.each([
    [null, 999_999, "unlimited"],
    [5000, 0, "ok"],
    [5000, 3999, "ok"],
    [5000, 4000, "warning"], // 80%
    [5000, 4999, "warning"],
    [5000, 5000, "full"],
    [5000, 5200, "full"],
  ] as const)("limit %s, used %s -> %s", (limit, used, level) => {
    expect(usageLevel({ limit, used })).toBe(level);
  });
});

describe("formatting", () => {
  it("shows numbers with thousands separators", () => {
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(3210)).toBe("3,210");
    expect(formatNumber(1234567)).toBe("1,234,567");
  });

  it("shows the answer time in ms or seconds, and a dash when there is none", () => {
    expect(formatDuration(850)).toBe("850 ms");
    expect(formatDuration(1234)).toBe("1.2 s");
    expect(formatDuration(null)).toBe("—");
  });

  it("counts whole days until the reset, never below zero", () => {
    expect(daysUntil("2027-01-01T00:00:00Z", NOW)).toBe(16);
    expect(daysUntil("2026-12-01T00:00:00Z", NOW)).toBe(0);
  });

  it("names the plan for people", () => {
    expect(planLabel("starter")).toBe("Starter");
  });
});
