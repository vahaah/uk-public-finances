import { formatGbpFromMillions, formatMonthLong, formatPercent } from "@/lib/format";

type Point = { period: string; value: number };

export type YearAmount = { year: string; millions: number };

export type FiscalAnswers = {
  month: string | null;
  monthLabel: string | null;
  debtMillions: number | null;
  debtShareOfGdp: number | null;
  debtExBoeShareOfGdp: number | null;
  borrowingLatestMillions: number | null;
  currentBudgetDeficitLatestMillions: number | null;
  financialYear: string | null;
  financialYearThrough: string | null;
  financialYearBorrowingMillions: number | null;
  previousFinancialYearBorrowingMillions: number | null;
  financialYearDeficitMillions: number | null;
  borrowingByFinancialYear: YearAmount[];
  deficitByCalendarYear: YearAmount[];
};

function fiscalYearOf(period: string): { startYear: number; label: string } {
  const year = Number(period.slice(0, 4));
  const month = Number(period.slice(5, 7));
  const startYear = month >= 4 ? year : year - 1;
  return { startYear, label: `${startYear}-${String(startYear + 1).slice(2)}` };
}

/** J5II and JW2T are stored as downloaded. The bulletin reports the negation. */
export function bulletinMillions(stored: number): number {
  return -stored;
}

export function financialYearToDate(months: Point[], through: string): number | null {
  const { startYear } = fiscalYearOf(through);
  const start = `${startYear}-04`;
  let sum = 0;
  let seen = 0;
  for (const row of months) {
    if (row.period >= start && row.period <= through) {
      sum += row.value;
      seen += 1;
    }
  }
  return seen > 0 ? bulletinMillions(sum) : null;
}

export function completeFinancialYears(months: Point[], count = 5): YearAmount[] {
  const byYear = new Map<string, { sum: number; n: number }>();
  for (const row of months) {
    const { label } = fiscalYearOf(row.period);
    const current = byYear.get(label) ?? { sum: 0, n: 0 };
    current.sum += row.value;
    current.n += 1;
    byYear.set(label, current);
  }
  return [...byYear.entries()]
    .filter(([, value]) => value.n === 12)
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-count)
    .map(([year, value]) => ({ year, millions: bulletinMillions(value.sum) }));
}

export function calendarYearBulletin(years: Point[], count = 5): YearAmount[] {
  return years.slice(-count).map((row) => ({ year: row.period, millions: bulletinMillions(row.value) }));
}

export function deficitWords(millions: number): { noun: string; amount: string } {
  return {
    noun: millions < 0 ? "current budget surplus" : "current budget deficit",
    amount: formatGbpFromMillions(Math.abs(millions)),
  };
}

export function borrowingWords(millions: number): { noun: string; amount: string } {
  return {
    noun: millions < 0 ? "surplus" : "borrowing",
    amount: formatGbpFromMillions(Math.abs(millions)),
  };
}

export function fiscalAnswersFromOns(data: {
  series: {
    j5ii?: { latest?: Point | null; months?: Point[]; years?: Point[] } | null;
    jw2t?: { latest?: Point | null; months?: Point[]; years?: Point[] } | null;
    kse6?: { latest?: Point | null } | null;
    hf6x?: { latest?: Point | null } | null;
    cpoa?: { latest?: Point | null } | null;
  };
  financialYear?: {
    year: string;
    through: string;
    borrowing: number;
    previousYearBorrowing: number | null;
  } | null;
  bulletinSign: {
    borrowingLatest: number | null;
    currentBudgetDeficitLatest: number | null;
    financialYearBorrowing: number | null;
    previousFinancialYearBorrowing: number | null;
  };
}): FiscalAnswers {
  const month = data.series.kse6?.latest?.period ?? data.series.j5ii?.latest?.period ?? data.series.jw2t?.latest?.period ?? null;
  const fy = data.financialYear ?? null;
  const jw2tMonths = data.series.jw2t?.months ?? [];
  return {
    month,
    monthLabel: month ? formatMonthLong(month) : null,
    debtMillions: data.series.kse6?.latest?.value ?? null,
    debtShareOfGdp: data.series.hf6x?.latest?.value ?? null,
    debtExBoeShareOfGdp: data.series.cpoa?.latest?.value ?? null,
    borrowingLatestMillions: data.bulletinSign.borrowingLatest,
    currentBudgetDeficitLatestMillions: data.bulletinSign.currentBudgetDeficitLatest,
    financialYear: fy?.year ?? null,
    financialYearThrough: fy?.through ?? null,
    financialYearBorrowingMillions: data.bulletinSign.financialYearBorrowing,
    previousFinancialYearBorrowingMillions: data.bulletinSign.previousFinancialYearBorrowing,
    financialYearDeficitMillions: fy ? financialYearToDate(jw2tMonths, fy.through) : null,
    borrowingByFinancialYear: completeFinancialYears(data.series.j5ii?.months ?? []),
    deficitByCalendarYear: calendarYearBulletin(data.series.jw2t?.years ?? []),
  };
}

export function debtLeadSentence(answers: FiscalAnswers): string | null {
  if (!answers.monthLabel || answers.debtMillions == null || answers.debtShareOfGdp == null) return null;
  const exBoe =
    answers.debtExBoeShareOfGdp == null
      ? ""
      : ` Excluding the Bank of England as well, the debt ratio was ${formatPercent(answers.debtExBoeShareOfGdp)} of GDP.`;
  return `UK national debt, measured as public sector net debt, was ${formatGbpFromMillions(answers.debtMillions)} at the end of ${answers.monthLabel}, ${formatPercent(answers.debtShareOfGdp)} of GDP.${exBoe}`;
}

export function deficitLeadSentence(answers: FiscalAnswers): string | null {
  if (!answers.monthLabel || answers.currentBudgetDeficitLatestMillions == null) return null;
  const latest = deficitWords(answers.currentBudgetDeficitLatestMillions);
  const fy =
    answers.financialYear && answers.financialYearThrough && answers.financialYearDeficitMillions != null
      ? ` In ${answers.financialYear} so far, April to ${formatMonthLong(answers.financialYearThrough)}, the ${deficitWords(answers.financialYearDeficitMillions).noun} was ${deficitWords(answers.financialYearDeficitMillions).amount}.`
      : "";
  return `The ${latest.noun} was ${latest.amount} in ${answers.monthLabel}.${fy}`;
}

export function borrowingLeadSentence(answers: FiscalAnswers): string | null {
  if (!answers.financialYear || !answers.financialYearThrough || answers.financialYearBorrowingMillions == null) return null;
  const fy = borrowingWords(answers.financialYearBorrowingMillions);
  const previous =
    answers.previousFinancialYearBorrowingMillions == null
      ? ""
      : ` In the same months of the previous financial year it was ${formatGbpFromMillions(answers.previousFinancialYearBorrowingMillions)}.`;
  const month =
    answers.monthLabel && answers.borrowingLatestMillions != null
      ? ` In ${answers.monthLabel} the public sector ${borrowingWords(answers.borrowingLatestMillions).noun === "surplus" ? "ran a surplus of" : "borrowed"} ${borrowingWords(answers.borrowingLatestMillions).amount}.`
      : "";
  return `Public sector net borrowing in ${answers.financialYear} to date (April to ${formatMonthLong(answers.financialYearThrough)}) was ${fy.amount}.${previous}${month}`;
}
