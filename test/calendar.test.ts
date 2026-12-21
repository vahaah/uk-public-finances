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
    expect(entries.map((entry) => entry.date)).toEqual(["2026-10-28", "2026-11-20", "2027-01-31", "2027-04-06"]);
    expect(nextEntry(entries, "2026-12-15")?.title).toBe("Self Assessment deadline");
    expect(nextEntry(entries, "2026-11-01")?.title).toBe("ONS public sector finances");
    expect(nextEntry(entries, "2027-02-01")?.href).toBe("/taxes/april-2027");
  });

  it("lists the Self Assessment deadline and the 6 April 2027 tax year with source links", () => {
    const entries = calendarEntries([], null);
    expect(entries.map((entry) => entry.id)).toEqual(["self-assessment-2027-01-31", "tax-year-2027-04-06"]);
    expect(entries[0]?.sourceHref).toBe("https://www.gov.uk/self-assessment-tax-returns/deadlines");
    expect(entries[1]?.href).toBe("/taxes/april-2027");
    expect(entries[1]?.sourceHref).toContain("annex-a-rates-and-allowances");
  });

  it("writes an all-day calendar feed", () => {
    const ics = calendarIcs(calendarEntries([event], null));
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261028");
    expect(ics).toContain("SUMMARY:Budget 2026");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270406");
    expect(ics).toContain("SUMMARY:New tax year: April 2027 tax changes");
    expect(ics).toContain("URL:https://budget.vahaah.com/taxes/april-2027");
  });
});
