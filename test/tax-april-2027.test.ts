import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { APRIL_2027_PATH, loadTaxApril2027, rateChartPoints, revenueChartPoints, taxApril2027Schema } from "@/lib/tax-april-2027";

describe("April 2027 tax fixture", () => {
  const data = loadTaxApril2027();

  it("loads the reviewed Annex A rates", () => {
    expect(data).not.toBeNull();
    if (!data) return;
    expect(data.incomeTax.savingsRates.y202627).toEqual({ starting: 0, basic: 20, higher: 40, additional: 45 });
    expect(data.incomeTax.savingsRates.y202728).toEqual({ starting: 0, basic: 24, higher: 44, additional: 49 });
    expect(data.incomeTax.propertyRates.y202728).toEqual({ basic: 24, higher: 44, additional: 49 });
    expect(data.incomeTax.mainRates.y202728).toEqual({ basic: 20, higher: 40, additional: 45 });
    expect(data.incomeTax.personalAllowance).toEqual({ y202627: 12570, y202728: 12570 });
    expect(data.inheritanceTax.unusedPensionsFrom).toBe("2027-04-06");
    expect(data.inheritanceTax.nilRateBand.y202728).toBe(325000);
    expect(data.selfAssessment.onlineDeadline).toBe("2027-01-31");
    expect(APRIL_2027_PATH).toBe("/taxes/april-2027");
  });

  it("keeps the OBR-certified scorecard figures from the committed file", () => {
    expect(data?.revenue.savingsFurtherTwoPoints.years.find((row) => row.year === "2027-28")?.million).toBe(125);
    expect(data?.revenue.propertyFurtherTwoPoints.years.find((row) => row.year === "2028-29")?.million).toBe(575);
    expect(data?.revenue.pensionsInheritanceTax.years.find((row) => row.year === "2027-28")?.million).toBe(710);
    expect(rateChartPoints(data!).find((point) => point.period === "Savings basic")).toEqual({ period: "Savings basic", previous: 20, current: 24 });
    expect(revenueChartPoints(data!).find((point) => point.period === "2027-28")).toEqual({ period: "2027-28", previous: 125, current: 35 });
  });

  it("rejects a fixture that invents a missing rate", () => {
    const raw = JSON.parse(readFileSync("fixtures/tax-april-2027.json", "utf8")) as { incomeTax: { savingsRates: { y202728: { basic: number } } } };
    raw.incomeTax.savingsRates.y202728.basic = Number.NaN;
    expect(taxApril2027Schema.safeParse(raw).success).toBe(false);
  });
});
