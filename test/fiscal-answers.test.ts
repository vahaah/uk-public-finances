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

const completeDeficitMonths = [
  { period: "2026-04", value: -4000 },
  { period: "2026-05", value: -5000 },
  { period: "2026-06", value: -6000 },
  { period: "2026-07", value: -7000 },
  { period: "2026-08", value: -8000 },
  { period: "2026-09", value: -15770 },
];

describe("fiscal answers", () => {
  it("sums a financial year to date only when every month is present", () => {
    expect(financialYearToDate(months, "2026-05")).toBe(5000);
    expect(financialYearToDate(completeDeficitMonths, "2026-09")).toBe(45770);
    expect(financialYearToDate(completeDeficitMonths.filter((row) => row.period !== "2026-06"), "2026-09")).toBeNull();
    expect(completeFinancialYears(months)).toEqual([{ year: "2025-26", millions: 12000 }]);
  });

  it("states debt, the Bank of England ratio, the deficit and borrowing from the snapshot", () => {
    const answers = fiscalAnswersFromOns({
      series: {
        j5ii: { latest: { period: "2026-09", value: -24520 }, months, years: [] },
        jw2t: {
          latest: { period: "2026-09", value: -15770 },
          months: completeDeficitMonths,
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
    expect(deficitLeadSentence(answers)).toContain("£45.8bn");
    expect(borrowingLeadSentence(answers)).toContain("£97.8bn");
    expect(answers.debtExBoeShareOfGdp).toBe(90.7);
  });

  it("keeps each series on its own observation month and names a surplus", () => {
    const answers = fiscalAnswersFromOns({
      series: {
        j5ii: { latest: { period: "2026-10", value: 31960 }, months, years: [] },
        jw2t: { latest: { period: "2026-10", value: 1000 }, months: completeDeficitMonths, years: [] },
        kse6: { latest: { period: "2026-09", value: 3004964 } },
        hf6x: { latest: { period: "2026-09", value: 94 } },
        cpoa: { latest: { period: "2026-08", value: 90.7 } },
      },
      financialYear: { year: "2026-27", through: "2026-09", borrowing: 5000, previousYearBorrowing: -102290 },
      bulletinSign: {
        borrowingLatest: -31960,
        currentBudgetDeficitLatest: -1000,
        financialYearBorrowing: -5000,
        previousFinancialYearBorrowing: 102290,
      },
    });
    expect(answers.debtMonthLabel).toBe("September 2026");
    expect(answers.borrowingMonthLabel).toBe("October 2026");
    expect(debtLeadSentence(answers)).toContain("90.7% of GDP at the end of August 2026");
    expect(deficitLeadSentence(answers)).toContain("current budget surplus was £1.0bn in October 2026");
    expect(borrowingLeadSentence(answers)).toContain("ran a surplus of £5.0bn");
    expect(borrowingLeadSentence(answers)).toContain("In October 2026 the public sector ran a surplus of £32.0bn");
  });
});
