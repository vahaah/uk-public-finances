import { describe, expect, it } from "vitest";

import { debtVsOutturnTakeaway, formatUnit, hasDuplicateUnitSuffix } from "@/lib/story-format";

describe("formatUnit", () => {
  it("includes of GDP once for a debt ratio", () => {
    expect(formatUnit(93.2, "pctGdp")).toBe("93.2% of GDP");
    expect(hasDuplicateUnitSuffix(formatUnit(93.2, "pctGdp"))).toBe(false);
  });

  it("does not repeat of GDP in the debt forecast takeaway", () => {
    const takeaway = debtVsOutturnTakeaway({
      period: "2024-25",
      outturn: 93.2,
      vintage: "July 2020",
      forecast: 102.1,
      gap: 93.2 - 102.1,
    });
    expect(takeaway).toBe(
      "For 2024-25, debt was 93.2% of GDP. The July 2020 forecast was 102.1% of GDP, an over-forecast of 8.9 percentage points.",
    );
    expect(takeaway).not.toContain("of GDP of GDP");
    expect(hasDuplicateUnitSuffix(takeaway)).toBe(false);
    expect(hasDuplicateUnitSuffix("For 2024-25, debt was 93.2% of GDP of GDP.")).toBe(true);
  });
});
