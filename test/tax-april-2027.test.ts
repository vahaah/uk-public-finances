import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { snapshotSchemas } from "@/lib/schema";
import { taxApril2027Schema } from "@/lib/tax-april-2027-schema";
import { APRIL_2027_PATH, loadTaxApril2027, parseTaxApril2027, rateChartPoints, revenueChartPoints, TAX_RATES_RAW } from "@/lib/tax-april-2027";

describe("April 2027 tax snapshot", () => {
  const data = loadTaxApril2027();

  it("loads the reviewed Annex A rates from the published snapshot", () => {
    expect(data).not.toBeNull();
    if (!data) return;
    const snapshot = snapshotSchemas["hmt-tax-rates"].parse(JSON.parse(readFileSync("fixtures/snapshots/hmt-tax-rates.json", "utf8")));
    expect(snapshot.sourceId).toBe("hmt-tax-rates");
    expect(snapshot.data.incomeTax.savingsRates.y202728.basic).toBe(24);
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

  it("keeps the OBR-certified scorecard figures and the HMRC dash for property in 2026-27", () => {
    expect(data?.revenue.savingsFurtherTwoPoints.years.find((row) => row.year === "2027-28")?.million).toBe(125);
    expect(data?.revenue.propertyFurtherTwoPoints.years.find((row) => row.year === "2026-27")?.million).toBeNull();
    expect(data?.revenue.propertyFurtherTwoPoints.years.find((row) => row.year === "2028-29")?.million).toBe(575);
    expect(data?.revenue.pensionsInheritanceTax.years.find((row) => row.year === "2026-27")?.million).toBeNull();
    expect(data?.revenue.pensionsInheritanceTax.years.find((row) => row.year === "2027-28")?.million).toBe(710);
    expect(rateChartPoints(data!).find((point) => point.period === "Savings basic")).toEqual({ period: "Savings basic", previous: 20, current: 24 });
    expect(revenueChartPoints(data!).find((point) => point.period === "2026-27")).toEqual({ period: "2026-27", previous: 15, current: null });
    expect(revenueChartPoints(data!).find((point) => point.period === "2027-28")).toEqual({ period: "2027-28", previous: 125, current: 35 });
  });

  it("rejects a raw extract that invents a missing rate", () => {
    const raw = JSON.parse(readFileSync(TAX_RATES_RAW, "utf8")) as { incomeTax: { savingsRates: { y202728: { basic: number } } } };
    raw.incomeTax.savingsRates.y202728.basic = Number.NaN;
    expect(taxApril2027Schema.safeParse(raw).success).toBe(false);
    expect(() => parseTaxApril2027(raw)).toThrow();
  });
});
