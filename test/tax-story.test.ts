import { describe, expect, it } from "vitest";

import { taxAngle, taxFacts, taxLede, taxPage, type TaxYear } from "@/lib/tax-story";

const history: TaxYear[] = [
  { year: "2024-25", total: 200, taxes: [{ name: "Income Tax", value: 80 }, { name: "National Insurance Contributions", value: 40 }, { name: "Value Added Tax", value: 30 }, { name: "Corporation Tax", value: 20 }, { name: "Energy Profits Levy", value: 5 }, { name: "Hydrocarbon Oil (Fuel duties)", value: 10 }, { name: "Inheritance Tax", value: 4 }] },
  { year: "2025-26", total: 250, taxes: [{ name: "Income Tax", value: 100 }, { name: "National Insurance Contributions", value: 50 }, { name: "Value Added Tax", value: 30 }, { name: "Corporation Tax", value: 25 }, { name: "Energy Profits Levy", value: 4 }, { name: "Hydrocarbon Oil (Fuel duties)", value: 10.1 }, { name: "Inheritance Tax", value: 5 }] },
];

describe("tax pages", () => {
  it("puts the live figure in the first sentence and keeps each tax's second paragraph distinct", () => {
    const income = taxFacts(taxPage("income-tax")!, history);
    const vat = taxFacts(taxPage("vat")!, history);
    const fuel = taxFacts(taxPage("fuel-duty")!, history);
    expect(taxLede(income!)).toContain("£0.1bn");
    expect(taxLede(income!)).toContain("40.0%");
    expect(taxAngle(income!, history)).toContain("National Insurance");
    expect(taxAngle(vat!, history)).not.toContain("National Insurance");
    expect(taxAngle(fuel!, history)).toContain("does not include duty rates");
  });
});
