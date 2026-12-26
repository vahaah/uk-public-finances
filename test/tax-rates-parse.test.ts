import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseTaxRates, type TaxRatesPage } from "@/lib/parsers/tax-rates";

function page(name: string): TaxRatesPage {
  const raw = JSON.parse(readFileSync(path.join("fixtures/raw/govuk/tax-rates", `${name}.json`), "utf8")) as {
    title?: string;
    base_path?: string;
    public_updated_at?: string;
    body?: string | null;
    parts?: { body?: string }[] | null;
  };
  const body = raw.body?.trim() ? raw.body : (raw.parts ?? []).map((part) => part.body ?? "").join("\n");
  return { title: raw.title, base_path: raw.base_path, public_updated_at: raw.public_updated_at, body };
}

describe("April 2027 tax rates parser", () => {
  it("reads the official GOV.UK pages into the snapshot schema", () => {
    const data = parseTaxRates({
      annexA: page("annex-a"),
      ootlar: page("ootlar"),
      savingsProperty: page("savings-property"),
      pensionsIht: page("pensions-iht"),
      pensionsTechnical: page("pensions-technical"),
      selfAssessment: page("self-assessment"),
      tradingAllowance: page("trading-allowance"),
      badr: page("badr"),
      founders: page("founders"),
      pta: page("pta"),
      budget2026: {
        title: "Budget 2026",
        base_path: "/government/publications/budget-2026-document",
        public_updated_at: "2026-10-28T13:30:00+00:00",
        body: "Budget 2026",
      },
    });
    expect(data.incomeTax.savingsRates.y202728).toEqual({ starting: 0, basic: 24, higher: 44, additional: 49 });
    expect(data.incomeTax.propertyRates.y202728).toEqual({ basic: 24, higher: 44, additional: 49 });
    expect(data.incomeTax.mainRates.y202728).toEqual({ basic: 20, higher: 40, additional: 45 });
    expect(data.incomeTax.personalAllowance).toEqual({ y202627: 12570, y202728: 12570 });
    expect(data.incomeTax.tradingAllowance).toEqual({ y202627: 1000, y202728: 3000 });
    expect(data.inheritanceTax.nilRateBand.y202728).toBe(325000);
    expect(data.inheritanceTax.withholdPercent).toBe(50);
    expect(data.inheritanceTax.fundsUnder).toBe(1000);
    expect(data.nationalInsurance.employerRate.y202728).toBe(15);
    expect(data.capitalGains.badrLifetimeLimit.y202728).toBe(500000);
    expect(data.capitalGains.foundersReliefRate).toBe(10);
    expect(data.revenue.savingsFurtherTwoPoints.years.find((row) => row.year === "2027-28")?.million).toBe(125);
    expect(data.revenue.propertyFurtherTwoPoints.years.find((row) => row.year === "2026-27")?.million).toBeNull();
    expect(data.revenue.tradingAllowance.years.find((row) => row.year === "2026-27")?.million).toBeNull();
    expect(data.hmrcEstimates.pensionsNewlyLiable).toBe(10500);
    expect(data.selfAssessment.onlineDeadline).toBe("2027-01-31");
    expect(data.annexUpdated).toBe("2026-11-05");
  });

  it("keeps the 2025-26 filing dates when the Self Assessment guide rolls forward", () => {
    const rolled = page("self-assessment");
    rolled.body = rolled.body
      .replaceAll("31 October 2026", "31 October 2027")
      .replaceAll("31 January 2027", "31 January 2028")
      .replaceAll("30 December 2026", "30 December 2027");
    const data = parseTaxRates({
      annexA: page("annex-a"),
      ootlar: page("ootlar"),
      savingsProperty: page("savings-property"),
      pensionsIht: page("pensions-iht"),
      pensionsTechnical: page("pensions-technical"),
      selfAssessment: rolled,
      tradingAllowance: page("trading-allowance"),
      badr: page("badr"),
      founders: page("founders"),
      pta: page("pta"),
      budget2026: {
        title: "Budget 2026",
        base_path: "/government/publications/budget-2026-document",
        public_updated_at: "2026-10-28T13:30:00+00:00",
        body: "Budget 2026",
      },
    });
    expect(data.selfAssessment).toEqual({
      taxYear: "2025-26",
      onlineDeadline: "2027-01-31",
      paperDeadline: "2026-10-31",
      taxCodeDeadline: "2026-12-30",
    });
    expect(data.incomeTax.savingsRates.y202728.basic).toBe(24);
  });
});
