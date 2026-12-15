import { describe, expect, it } from "vitest";

import { calendarEntries, calendarIcs, nextEntry, parseOnsRelease } from "@/lib/fiscal-calendar";
import { hundredPounds, spendingShares } from "@/lib/spending-shares";
import type { FiscalEvent } from "@/lib/budgets/events";

describe("spending shares", () => {
  it("splits £100 with the largest remainder so the pounds add to 100", () => {
    const shares = spendingShares(
      [
        { name: "1. Health", value: 30.2 },
        { name: "2. Education", value: 69.8 },
      ],
      null,
    );
    const pounds = hundredPounds(shares);
    expect(pounds.reduce((sum, row) => sum + row.pounds, 0)).toBe(100);
  });
});

describe("fiscal calendar", () => {
  const event = {
    slug: "2026-10-budget",
    date: "2026-10-28",
    name: "Budget 2026",
    shortName: null,
    type: "budget",
    dateStatus: "verified",
  } as FiscalEvent;

  it("parses an ONS next-release label and does not invent a date", () => {
    expect(parseOnsRelease("20 November 2026")).toBe("2026-11-20");
    expect(parseOnsRelease("not stated")).toBeNull();
    const entries = calendarEntries([event], "20 November 2026");
    expect(entries.map((entry) => entry.date)).toEqual(["2026-10-28", "2026-11-20"]);
    expect(nextEntry(entries, "2026-12-15")).toBeNull();
    expect(nextEntry(entries, "2026-11-01")?.title).toBe("ONS public sector finances");
  });

  it("writes an all-day calendar feed", () => {
    const ics = calendarIcs(calendarEntries([event], null));
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261028");
    expect(ics).toContain("SUMMARY:Budget 2026");
  });
});
