import { describe, expect, it } from "vitest";

import {
  borrowingLeadSentence,
  completeFinancialYears,
  debtLeadSentence,
  deficitLeadSentence,
  financialYearToDate,
  fiscalAnswersFromOns,
} from "@/lib/fiscal-answers";

const months = [
  { period: "2025-04", value: -1000 },
  { period: "2025-05", value: -1000 },
  { period: "2025-06", value: -1000 },
  { period: "2025-07", value: -1000 },
  { period: "2025-08", value: -1000 },
  { period: "2025-09", value: -1000 },
  { period: "2025-10", value: -1000 },
  { period: "2025-11", value: -1000 },
  { period: "2025-12", value: -1000 },
  { period: "2026-01", value: -1000 },
  { period: "2026-02", value: -1000 },
  { period: "2026-03", value: -1000 },
  { period: "2026-04", value: -2000 },
  { period: "2026-05", value: -3000 },
];

describe("fiscal answers", () => {
  it("sums a financial year to date with the bulletin sign", () => {
    expect(financialYearToDate(months, "2026-05")).toBe(5000);
    expect(completeFinancialYears(months)).toEqual([{ year: "2025-26", millions: 12000 }]);
  });

  it("states debt, the Bank of England ratio, the deficit and borrowing from the snapshot", () => {
    const answers = fiscalAnswersFromOns({
      series: {
        j5ii: { latest: { period: "2026-09", value: -24520 }, months, years: [] },
        jw2t: {
          latest: { period: "2026-09", value: -15770 },
          months: [
            { period: "2026-04", value: -4000 },
            { period: "2026-05", value: -5000 },
            { period: "2026-09", value: -15770 },
          ],
          years: [{ period: "2025", value: -70558 }],
        },
        kse6: { latest: { period: "2026-09", value: 3004964 } },
        hf6x: { latest: { period: "2026-09", value: 94 } },
        cpoa: { latest: { period: "2026-09", value: 90.7 } },
      },
      financialYear: { year: "2026-27", through: "2026-09", borrowing: -97841, previousYearBorrowing: -102290 },
      bulletinSign: {
        borrowingLatest: 24520,
        currentBudgetDeficitLatest: 15770,
        financialYearBorrowing: 97841,
        previousFinancialYearBorrowing: 102290,
      },
    });
    expect(debtLeadSentence(answers)).toBe(
      "UK national debt, measured as public sector net debt, was £3,005.0bn at the end of September 2026, 94.0% of GDP. Excluding the Bank of England as well, the debt ratio was 90.7% of GDP.",
    );
    expect(deficitLeadSentence(answers)).toContain("current budget deficit was £15.8bn in September 2026");
    expect(borrowingLeadSentence(answers)).toContain("£97.8bn");
    expect(answers.debtExBoeShareOfGdp).toBe(90.7);
  });
});
