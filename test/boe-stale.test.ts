import { describe, expect, it } from "vitest";

import {
  boeYieldsAreStale,
  englandAndWalesBankHolidays,
  ukBusinessDaysAfter,
} from "@/lib/uk-business-days";

describe("UK bank holidays", () => {
  it("lists the 2026 Christmas substitutes and Easter", () => {
    const holidays = englandAndWalesBankHolidays(2026);
    expect(holidays.has("2026-04-03")).toBe(true);
    expect(holidays.has("2026-04-06")).toBe(true);
    expect(holidays.has("2026-12-25")).toBe(true);
    expect(holidays.has("2026-12-28")).toBe(true);
    expect(holidays.has("2026-12-24")).toBe(false);
  });

  it("moves Christmas and Boxing Day when they fall at the weekend", () => {
    const holidays = englandAndWalesBankHolidays(2027);
    expect(holidays.has("2027-12-25")).toBe(false);
    expect(holidays.has("2027-12-27")).toBe(true);
    expect(holidays.has("2027-12-28")).toBe(true);
  });
});

describe("boe-yields staleness", () => {
  it("does not treat the Christmas 2026 stretch as stale", () => {
    expect(ukBusinessDaysAfter("2026-12-24", "2026-12-30")).toBe(2);
    expect(boeYieldsAreStale("2026-12-24", new Date("2026-12-30T20:00:00.000Z"))).toBe(false);
  });

  it("does not treat the Easter 2026 stretch as stale", () => {
    expect(ukBusinessDaysAfter("2026-04-02", "2026-04-07")).toBe(1);
    expect(boeYieldsAreStale("2026-04-02", new Date("2026-04-07T12:00:00.000Z"))).toBe(false);
    expect(boeYieldsAreStale("2026-04-02", new Date("2026-04-10T12:00:00.000Z"))).toBe(false);
  });

  it("still flags a Bank of England series that has missed more than five UK business days", () => {
    expect(boeYieldsAreStale("2026-12-24", new Date("2027-01-06T12:00:00.000Z"))).toBe(true);
    expect(boeYieldsAreStale("2026-04-02", new Date("2026-04-14T12:00:00.000Z"))).toBe(true);
    expect(boeYieldsAreStale("2026-12-18", new Date("2026-12-30T12:00:00.000Z"))).toBe(true);
  });
});
