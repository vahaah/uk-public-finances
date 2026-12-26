import { formatGbpFromMillions, formatMonthLong, formatPercent } from "@/lib/format";

type Point = { period: string; value: number };

export type YearAmount = { year: string; millions: number };

export type FiscalAnswers = {
  debtMonth: string | null;
  debtMonthLabel: string | null;
  borrowingMonth: string | null;
  borrowingMonthLabel: string | null;
  deficitMonth: string | null;
  deficitMonthLabel: string | null;
  debtRatioMonthLabel: string | null;
  debtExBoeMonthLabel: string | null;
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

function nextMonth(period: string): string {
  const year = Number(period.slice(0, 4));
  const month = Number(period.slice(5, 7));
  return month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
}

function monthsFromAprilThrough(through: string): string[] {
  const { startYear } = fiscalYearOf(through);
  const periods: string[] = [];
  for (let period = `${startYear}-04`; period <= through; period = nextMonth(period)) {
    periods.push(period);
  }
  return periods;
}

function label(period: string | null | undefined): string | null {
  return period ? formatMonthLong(period) : null;
}

/** J5II and JW2T are stored as downloaded. The bulletin reports the negation. */
export function bulletinMillions(stored: number): number {
  return -stored;
}

export function financialYearToDate(months: Point[], through: string): number | null {
  const expected = monthsFromAprilThrough(through);
  const byPeriod = new Map(months.map((row) => [row.period, row.value]));
  let sum = 0;
  for (const period of expected) {
    const value = byPeriod.get(period);
    if (value == null) return null;
    sum += value;
  }
  return expected.length > 0 ? bulletinMillions(sum) : null;
}

export function completeFinancialYears(months: Point[], count = 5): YearAmount[] {
  const byYear = new Map<string, Map<string, number>>();
  for (const row of months) {
    const { label: year } = fiscalYearOf(row.period);
    const current = byYear.get(year) ?? new Map<string, number>();
    current.set(row.period, row.value);
    byYear.set(year, current);
  }
  return [...byYear.entries()]
    .filter(([year, values]) => {
      const start = `${year.slice(0, 4)}-04`;
      const end = `${Number(year.slice(0, 4)) + 1}-03`;
      return monthsFromAprilThrough(end).every((period) => values.has(period)) && values.has(start);
    })
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-count)
    .map(([year, values]) => ({
      year,
      millions: bulletinMillions([...values.values()].reduce((sum, value) => sum + value, 0)),
    }));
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

export function formatYearAmount(millions: number): string {
  const words = borrowingWords(millions);
  return words.noun === "surplus" ? `${words.amount} surplus` : words.amount;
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
  const fy = data.financialYear ?? null;
  const jw2tMonths = data.series.jw2t?.months ?? [];
  const debtMonth = data.series.kse6?.latest?.period ?? null;
  const borrowingMonth = data.series.j5ii?.latest?.period ?? null;
  const deficitMonth = data.series.jw2t?.latest?.period ?? null;
  return {
    debtMonth,
    debtMonthLabel: label(debtMonth),
    borrowingMonth,
    borrowingMonthLabel: label(borrowingMonth),
    deficitMonth,
    deficitMonthLabel: label(deficitMonth),
    debtRatioMonthLabel: label(data.series.hf6x?.latest?.period),
    debtExBoeMonthLabel: label(data.series.cpoa?.latest?.period),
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
  if (!answers.debtMonthLabel || answers.debtMillions == null || answers.debtShareOfGdp == null) return null;
  const ratioPeriod =
    answers.debtRatioMonthLabel && answers.debtRatioMonthLabel !== answers.debtMonthLabel
      ? ` The debt ratio was ${formatPercent(answers.debtShareOfGdp)} of GDP at the end of ${answers.debtRatioMonthLabel}.`
      : ` ${formatPercent(answers.debtShareOfGdp)} of GDP.`;
  const exBoe =
    answers.debtExBoeShareOfGdp == null
      ? ""
      : ` Excluding the Bank of England as well, the debt ratio was ${formatPercent(answers.debtExBoeShareOfGdp)} of GDP${
          answers.debtExBoeMonthLabel && answers.debtExBoeMonthLabel !== (answers.debtRatioMonthLabel ?? answers.debtMonthLabel)
            ? ` at the end of ${answers.debtExBoeMonthLabel}`
            : ""
        }.`;
  if (answers.debtRatioMonthLabel && answers.debtRatioMonthLabel !== answers.debtMonthLabel) {
    return `UK national debt, measured as public sector net debt, was ${formatGbpFromMillions(answers.debtMillions)} at the end of ${answers.debtMonthLabel}.${ratioPeriod}${exBoe}`;
  }
  return `UK national debt, measured as public sector net debt, was ${formatGbpFromMillions(answers.debtMillions)} at the end of ${answers.debtMonthLabel},${ratioPeriod}${exBoe}`;
}

export function deficitLeadSentence(answers: FiscalAnswers): string | null {
  if (!answers.deficitMonthLabel || answers.currentBudgetDeficitLatestMillions == null) return null;
  const latest = deficitWords(answers.currentBudgetDeficitLatestMillions);
  const fy =
    answers.financialYear && answers.financialYearThrough && answers.financialYearDeficitMillions != null
      ? ` In ${answers.financialYear} so far, April to ${formatMonthLong(answers.financialYearThrough)}, the ${deficitWords(answers.financialYearDeficitMillions).noun} was ${deficitWords(answers.financialYearDeficitMillions).amount}.`
      : "";
  return `The ${latest.noun} was ${latest.amount} in ${answers.deficitMonthLabel}.${fy}`;
}

export function borrowingLeadSentence(answers: FiscalAnswers): string | null {
  if (!answers.financialYear || !answers.financialYearThrough || answers.financialYearBorrowingMillions == null) return null;
  const fy = borrowingWords(answers.financialYearBorrowingMillions);
  const previous =
    answers.previousFinancialYearBorrowingMillions == null
      ? ""
      : ` In the same months of the previous financial year it was ${formatYearAmount(answers.previousFinancialYearBorrowingMillions)}.`;
  const month =
    answers.borrowingMonthLabel && answers.borrowingLatestMillions != null
      ? ` In ${answers.borrowingMonthLabel} the public sector ${borrowingWords(answers.borrowingLatestMillions).noun === "surplus" ? "ran a surplus of" : "borrowed"} ${borrowingWords(answers.borrowingLatestMillions).amount}.`
      : "";
  const opening =
    fy.noun === "surplus"
      ? `The public sector ran a surplus of ${fy.amount} in ${answers.financialYear} to date (April to ${formatMonthLong(answers.financialYearThrough)}).`
      : `Public sector net borrowing in ${answers.financialYear} to date (April to ${formatMonthLong(answers.financialYearThrough)}) was ${fy.amount}.`;
  return `${opening}${previous}${month}`;
}
