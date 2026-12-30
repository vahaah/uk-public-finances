import type { CentralForecast } from "@/lib/budgets/economy-forecast";
import { TITLE_SUFFIX, TITLE_TAG_MAX, clampDescription } from "@/lib/page-copy";
import { formatBillions, formatDateLong, formatGbpFromMillions, formatMillions, formatMonthLong, formatPercent, formatPounds } from "@/lib/format";

export type ForecastHeadlines = {
  label: string;
  gdp: { period: string; value: number } | null;
  cpi: { period: string; value: number } | null;
  bankRate: { period: string; value: number } | null;
  borrowing: { period: string; value: number } | null;
  debt: { period: string; value: number } | null;
};

/** Page title, description, and the one sentence used on the share card and as its alt text. */
export type ShareCopy = {
  kicker: string;
  title: string;
  description: string;
  sentence: string;
  version: string;
};

const TITLE_MAX = TITLE_TAG_MAX - TITLE_SUFFIX.length;

export function fitTitle(preferred: string, fallback: string): string {
  return preferred.length <= TITLE_MAX ? preferred : fallback;
}

/** Stamp for the og:image URL. A new release is a new URL, so the card is not stuck for a day. */
export function cardVersion(...stamps: (string | null | undefined)[]): string {
  const picked = stamps.filter((stamp): stamp is string => Boolean(stamp)).sort();
  return (picked.at(-1) ?? "none").slice(0, 16);
}

export function homeSentence(input: {
  month: string;
  receiptsMillions: number;
  spendingMillions: number;
  /** Bulletin sign: positive is borrowing. */
  borrowingMillions: number;
} | null): string | null {
  if (!input) return null;
  const month = formatMonthLong(input.month);
  const received = formatGbpFromMillions(input.receiptsMillions);
  const spent = formatGbpFromMillions(input.spendingMillions);
  const amount = formatGbpFromMillions(Math.abs(input.borrowingMillions));
  const gap = input.borrowingMillions < 0 ? `ran a surplus of ${amount}` : `borrowed ${amount}`;
  return `In ${month} the public sector received ${received}, spent ${spent} and ${gap}.`;
}

export function homeCard(
  input: { month: string; receiptsMillions: number; spendingMillions: number; borrowingMillions: number } | null,
  version: string,
  fallbackTitle: string,
): ShareCopy | null {
  const sentence = homeSentence(input);
  if (!sentence || !input) return null;
  return {
    kicker: "Overview",
    title: fitTitle(`UK budget breakdown, ${formatMonthLong(input.month)}`, fallbackTitle),
    description: clampDescription(sentence),
    sentence,
    version,
  };
}

export function borrowingSentence(fy: { year: string; through: string } | null, borrowingMillions: number | null): string | null {
  if (!fy || borrowingMillions == null) return null;
  const through = formatMonthLong(fy.through);
  const amount = formatGbpFromMillions(Math.abs(borrowingMillions));
  if (borrowingMillions < 0) return `The public sector ran a surplus of ${amount} so far in ${fy.year} (April to ${through}).`;
  return `Public sector net borrowing so far in ${fy.year} (April to ${through}) was ${amount}.`;
}

export function borrowingCard(
  fy: { year: string; through: string } | null,
  borrowingMillions: number | null,
  version: string,
  fallbackTitle: string,
): ShareCopy | null {
  const sentence = borrowingSentence(fy, borrowingMillions);
  if (!sentence || !fy || borrowingMillions == null) return null;
  const amount = formatGbpFromMillions(Math.abs(borrowingMillions));
  const title = borrowingMillions < 0 ? `UK surplus: ${amount} in ${fy.year}` : `UK borrowing: ${amount} in ${fy.year}`;
  const description = clampDescription(
    borrowingMillions < 0
      ? `UK budget surplus: ${sentence}`
      : `UK budget deficit and borrowing: ${sentence}`,
  );
  return { kicker: "Borrowing", title: fitTitle(title, fallbackTitle), description, sentence, version };
}

export function debtSentence(month: string | null, debtMillions: number | null, ratio: number | null): string | null {
  if (!month || debtMillions == null || ratio == null) return null;
  return `Public sector net debt was ${formatGbpFromMillions(debtMillions)} at the end of ${formatMonthLong(month)}, ${formatPercent(ratio)} of GDP.`;
}

export function debtCard(
  month: string | null,
  debtMillions: number | null,
  ratio: number | null,
  version: string,
  fallbackTitle: string,
): ShareCopy | null {
  const sentence = debtSentence(month, debtMillions, ratio);
  if (!sentence || debtMillions == null || ratio == null) return null;
  const title = `UK debt: ${formatGbpFromMillions(debtMillions)}, ${formatPercent(ratio)} of GDP`;
  const description = clampDescription(`UK national debt: ${sentence}`);
  return { kicker: "Debt", title: fitTitle(title, fallbackTitle), description, sentence, version };
}

export function receiptsSentence(year: string, totalMillions: number): string {
  return `HMRC received ${formatGbpFromMillions(totalMillions)} in tax and National Insurance in ${year}.`;
}

export function receiptsMetaDescription(year: string, totalMillions: number): string {
  return clampDescription(
    `${receiptsSentence(year, totalMillions)} Cash collected by tax, including income tax, National Insurance, VAT and corporation tax.`,
  );
}

export function receiptsCard(year: string, totalMillions: number, version: string): ShareCopy {
  const sentence = receiptsSentence(year, totalMillions);
  return { kicker: "Receipts", title: `UK tax receipts, ${year}`, description: receiptsMetaDescription(year, totalMillions), sentence, version };
}

export function spendingSentence(year: string, servicesBn: number | null, totalManagedBn: number | null): string | null {
  if (servicesBn == null) return null;
  const services = formatBillions(servicesBn);
  if (totalManagedBn == null) return `Public spending on services was ${services} in ${year}.`;
  return `In ${year}, public spending on services was ${services} and total managed expenditure was ${formatBillions(totalManagedBn)}.`;
}

export function spendingBreakdownSentence(year: string, pounds: { name: string; pounds: number }[]): string | null {
  const top = pounds.filter((row) => row.pounds > 0).slice(0, 3);
  if (top.length === 0) return null;
  const parts = top.map((row) => `£${row.pounds} on ${row.name.toLowerCase()}`);
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
  return `Of each £100 of UK spending on services in ${year}, ${list}.`;
}

export function spendingCard(
  year: string,
  servicesBn: number | null,
  totalManagedBn: number | null,
  version: string,
  pounds: { name: string; pounds: number }[] = [],
): ShareCopy | null {
  const totals = spendingSentence(year, servicesBn, totalManagedBn);
  if (!totals) return null;
  const breakdown = spendingBreakdownSentence(year, pounds);
  const sentence = breakdown ?? totals;
  return {
    kicker: "Spending",
    title: fitTitle(`UK spending breakdown, ${year}`, "UK government spending breakdown"),
    description: clampDescription(breakdown ? `${breakdown} Tax is not earmarked.` : totals),
    sentence,
    version,
  };
}

function quarterLabel(period: string): string {
  const match = /^(\d{4})Q([1-4])$/.exec(period);
  if (!match?.[1] || !match[2]) return period;
  const names = ["first", "second", "third", "fourth"] as const;
  return `the ${names[Number(match[2]) - 1]} quarter of ${match[1]}`;
}

export function forecastHeadlinesSentence(headlines: ForecastHeadlines): string | null {
  const bits: string[] = [];
  if (headlines.gdp) bits.push(`real GDP growth of ${formatPercent(headlines.gdp.value)} in ${headlines.gdp.period}`);
  if (headlines.cpi) bits.push(`CPI inflation of ${formatPercent(headlines.cpi.value)} in ${headlines.cpi.period}`);
  if (headlines.bankRate) bits.push(`Bank Rate of ${formatPercent(headlines.bankRate.value)} in ${quarterLabel(headlines.bankRate.period)}`);
  if (headlines.borrowing) bits.push(`borrowing of ${formatBillions(headlines.borrowing.value)} in ${headlines.borrowing.period}`);
  if (headlines.debt) bits.push(`public sector net debt of ${formatBillions(headlines.debt.value)} in ${headlines.debt.period}`);
  if (bits.length === 0) return null;
  const list = bits.length === 1 ? bits[0] : `${bits.slice(0, -1).join(", ")} and ${bits.at(-1)}`;
  return `The OBR's ${headlines.label} forecast is for ${list}.`;
}

export function forecastsCard(headlines: ForecastHeadlines, version: string): ShareCopy | null {
  if (!forecastHeadlinesSentence(headlines)) return null;
  const bits = [
    headlines.gdp ? `GDP ${formatPercent(headlines.gdp.value)}` : null,
    headlines.cpi ? `CPI ${formatPercent(headlines.cpi.value)}` : null,
    headlines.bankRate ? `Bank Rate ${formatPercent(headlines.bankRate.value)}` : null,
    headlines.borrowing ? `borrowing ${formatBillions(headlines.borrowing.value)}` : null,
    headlines.debt ? `debt ${formatBillions(headlines.debt.value)}` : null,
  ].filter((bit): bit is string => bit != null);
  const description = clampDescription(`OBR budget forecast, ${headlines.label}: ${bits.join(", ")}.`);
  return {
    kicker: "OBR forecast",
    title: fitTitle(`OBR budget forecast, ${headlines.label}`, "OBR budget forecast"),
    description,
    sentence: description,
    version,
  };
}

export function forecastsMetaDescription(headlines: ForecastHeadlines): string {
  const bits = [
    headlines.gdp ? `GDP ${formatPercent(headlines.gdp.value)} in ${headlines.gdp.period}` : null,
    headlines.cpi ? `CPI ${formatPercent(headlines.cpi.value)}` : null,
    headlines.bankRate ? `Bank Rate ${formatPercent(headlines.bankRate.value)}` : null,
    headlines.borrowing ? `borrowing ${formatBillions(headlines.borrowing.value)}` : null,
  ].filter((bit): bit is string => bit != null);
  return clampDescription(`Latest OBR forecast and OBR interest rate forecast, ${headlines.label}: ${bits.join(", ")}.`);
}

/** Year-ahead borrowing forecast for one fiscal event. Null when the OBR figure is not loaded. */
export function eventForecastSentence(label: string, fy: string | null, forecastBn: number | null): string | null {
  if (!fy || forecastBn == null) return null;
  return `At ${label}, the OBR forecast borrowing of ${formatBillions(forecastBn)} in ${fy}.`;
}

export function eventCard(label: string, fy: string | null, forecastBn: number | null, version: string): ShareCopy | null {
  const sentence = eventForecastSentence(label, fy, forecastBn);
  if (!sentence || !fy) return null;
  return {
    kicker: "Budgets",
    title: fitTitle(`${label}: ${formatBillions(forecastBn ?? 0)} in ${fy}`, label),
    description: clampDescription(sentence),
    sentence,
    version,
  };
}

/** The explained page's opening sentence. The page adds the date and chancellor after it. */
export function explainedSentence(input: {
  currentLabel: string | null;
  previousLabel: string | null;
  fy: string;
  current: number | null;
  previous: number | null;
  date: string;
}): string {
  const currentLabel = input.currentLabel ?? "latest";
  const previousLabel = input.previousLabel ?? "previous";
  if (input.current != null) {
    const compared =
      input.previous != null ? `, compared with ${formatBillions(input.previous)} in its ${previousLabel} forecast` : "";
    return `The OBR's ${currentLabel} forecast puts UK public sector net borrowing at ${formatBillions(input.current)} in ${input.fy}${compared}.`;
  }
  return `${formatDateLong(input.date)}. What the OBR's ${currentLabel} forecast says about the economy and the public finances, compared with its ${previousLabel} forecast.`;
}

export function explainedMetaDescription(label: string, sentence: string): string {
  return clampDescription(`UK ${label} explained. ${sentence}`);
}

export function explainedBorrowingFigures(input: {
  fy: string;
  psnb?: { current: number | null; previous: number | null } | null;
  central?: { borrowing: { period: string; value: number }[] } | null;
}): { current: number | null; previous: number | null } {
  if (input.psnb?.current != null) return { current: input.psnb.current, previous: input.psnb.previous };
  const point = input.central?.borrowing.find((item) => item.period === input.fy);
  return { current: point?.value ?? null, previous: input.psnb?.previous ?? null };
}

export function taxpayersSentence(millions: number, year: string, top1: number | null): string {
  const people = millions.toLocaleString("en-GB", { maximumFractionDigits: 1 });
  const share = top1 == null ? "" : ` The top 1% pay ${formatPercent(top1)} of income tax.`;
  return `HMRC projects ${people} million income taxpayers in ${year}.${share}`;
}

export function percentilesCard(year: string, median: number | null, top1: number | null, projected: boolean, version: string): ShareCopy {
  const basis = projected ? "HMRC projects" : "HMRC reports";
  const sentence =
    median == null
      ? `${basis} the income breakpoints for UK income taxpayers in ${year}.`
      : `${basis} the median income taxpayer at ${formatPounds(median)} in ${year}${top1 == null ? "" : `, and the top 1% starting at ${formatPounds(top1)}`}.`;
  return {
    kicker: "Income tax",
    title: fitTitle("Where do you sit among UK taxpayers?", "UK income taxpayer percentiles"),
    description: clampDescription(sentence),
    sentence,
    version,
  };
}

export function taxpayersMetaDescription(millions: number, year: string, top1: number | null): string {
  const people = millions.toLocaleString("en-GB", { maximumFractionDigits: 1 });
  const share = top1 == null ? "" : ` The top 1% pay ${formatPercent(top1)} of income tax.`;
  return clampDescription(
    `How many UK income taxpayers? HMRC projects ${people} million in ${year}.${share} Counts by tax rate, from HMRC.`,
  );
}

export function taxpayersCard(millions: number, year: string, top1: number | null, version: string): ShareCopy {
  const sentence = taxpayersSentence(millions, year, top1);
  const people = millions.toLocaleString("en-GB", { maximumFractionDigits: 1 });
  return {
    kicker: "Income tax",
    title: fitTitle(`${people} million UK income taxpayers`, "How many people pay UK income tax?"),
    description: taxpayersMetaDescription(millions, year, top1),
    sentence,
    version,
  };
}

export function economySentence(central: CentralForecast): string | null {
  const gdp = central.gdp[0];
  if (!gdp) return null;
  const cpi = central.cpi.find((point) => point.period === gdp.period);
  const unemployment = central.unemployment.find((point) => point.period === gdp.period);
  if (!cpi || !unemployment) return null;
  const rate = central.bankRate.find((point) => point.period === `${gdp.period}Q4` && point.current != null);
  const rateBit = rate?.current != null ? ` Bank Rate in that forecast is ${formatPercent(rate.current)} in the fourth quarter of ${gdp.period}.` : "";
  return `The OBR's ${central.currentLabel} forecast is for real GDP growth of ${formatPercent(gdp.value)} in ${gdp.period}, CPI inflation of ${formatPercent(cpi.value)} and an unemployment rate of ${formatPercent(unemployment.value)}.${rateBit}`;
}

export function budgetForecastSentence(central: CentralForecast): string | null {
  const year = central.borrowing[0];
  if (!year) return null;
  return `The OBR's ${central.currentLabel} budget forecast is for public sector net borrowing of ${formatBillions(year.value)} in ${year.period}.`;
}

export function debtInterestSentence(month: string, interestMillions: number, perDayMillions: number | null, share: number | null): string {
  const daily = perDayMillions == null ? "" : `, ${formatMillions(perDayMillions)} a day`;
  const ofReceipts = share == null ? "" : `, ${formatPercent(share)} of receipts that month`;
  return `Central government debt interest was ${formatGbpFromMillions(interestMillions)} in ${formatMonthLong(month)}${daily}${ofReceipts}.`;
}

export function debtInterestCard(month: string, interestMillions: number, perDayMillionsValue: number | null, share: number | null, version: string): ShareCopy {
  const sentence = debtInterestSentence(month, interestMillions, perDayMillionsValue, share);
  return {
    kicker: "Debt interest",
    title: fitTitle(`Debt interest: ${formatGbpFromMillions(interestMillions)} in ${formatMonthLong(month)}`, "How much is UK debt interest?"),
    description: clampDescription(sentence),
    sentence,
    version,
  };
}

export function economyCard(central: CentralForecast, version: string): ShareCopy | null {
  const sentence = economySentence(central);
  const gdp = central.gdp[0];
  if (!sentence || !gdp) return null;
  return {
    kicker: "OBR forecast",
    title: fitTitle(`OBR: GDP ${formatPercent(gdp.value)} in ${gdp.period}`, "OBR GDP, inflation and Bank Rate"),
    description: clampDescription(sentence),
    sentence,
    version,
  };
}

export function explainedCard(
  label: string,
  sentence: string,
  version: string,
): ShareCopy {
  return {
    kicker: "Budgets",
    title: fitTitle(`UK ${label} explained`, "Budget explained"),
    description: clampDescription(sentence),
    sentence,
    version,
  };
}
