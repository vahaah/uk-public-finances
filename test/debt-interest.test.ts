import { describe, expect, it } from "vitest";

import { daysInMonth, perDayMillions, shareOfReceipts } from "@/lib/debt-interest";

describe("debt interest per day", () => {
  it("divides a monthly total by the days in that month", () => {
    expect(daysInMonth("2026-04")).toBe(30);
    expect(daysInMonth("2026-02")).toBe(28);
    expect(perDayMillions(3000, "2026-04")).toBe(100);
    expect(shareOfReceipts(25, 100)).toBe(25);
    expect(perDayMillions(10, "nope")).toBeNull();
  });
});
