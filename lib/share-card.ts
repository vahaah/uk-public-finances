import { eventLabel, financialYearOf } from "@/lib/budgets/events";
import { perDayMillions, shareOfReceipts } from "@/lib/debt-interest";
import { taxFacts, taxLede, taxPage } from "@/lib/tax-story";
import { loadYearAhead } from "@/lib/budgets/year-ahead";
import { storyEvents } from "@/lib/story";
import {
  borrowingCard,
  cardVersion,
  debtCard,
  debtInterestCard,
  economyCard,
  eventCard,
  explainedBorrowingFigures,
  explainedCard,
  explainedMetaDescription,
  explainedSentence,
  homeCard,
  receiptsCard,
  spendingCard,
  taxpayersCard,
  forecastsCard,
  forecastsMetaDescription,
  percentilesCard,
  type ForecastHeadlines,
  type ShareCopy,
} from "@/lib/headlines";
import { PAGE_COPY } from "@/lib/page-copy";
import { firstForecast, seriesNamed, vintageLabel } from "@/lib/forecasts-view";
import { hundredPounds, spendingShares } from "@/lib/spending-shares";
import { readSnapshot, takeSnapshot } from "@/lib/store";

/**
 * Live sentence for a page, from the snapshot that page already shows.
 * The /og route and generateMetadata both use this, so the card and its alt match.
 */
export async function shareCard(path: string): Promise<ShareCopy | null> {
  if (path === "/") return homeShare();
  if (path === "/borrowing") return borrowingShare();
  if (path === "/debt") return debtShare();
  if (path === "/debt/interest") return debtInterestShare();
  if (path === "/receipts") return receiptsShare();
  if (path === "/spending") return spendingShare();
  if (path === "/taxpayers") return taxpayersShare();
  if (path === "/taxpayers/percentiles") return percentilesShare();
  if (path === "/forecasts") return forecastsShare();
  if (path === "/forecasts/economy") return economyShare();
  const taxPath = /^\/taxes\/([^/]+)$/.exec(path);
  if (taxPath?.[1]) return taxShare(taxPath[1]);
  const explained = /^\/budgets\/([^/]+)\/explained$/.exec(path);
  if (explained) return explainedShare(explained[1] ?? "");
  const event = /^\/budgets\/([^/]+)$/.exec(path);
  if (event && event[1] !== "rules") return eventShare(event[1] ?? "");
  return null;
}

async function homeShare(): Promise<ShareCopy | null> {
  const ons = takeSnapshot("ons-psf", (await readSnapshot("ons-psf")).snapshot);
  const month = ons?.data.series.j5ii?.latest?.period;
  const receipts = ons?.data.series.jw2o?.latest?.value;
  const spending = ons?.data.series.kx5q?.latest?.value;
  const borrowing = ons?.data.bulletinSign.borrowingLatest;
  if (!ons || !month || receipts == null || spending == null || borrowing == null) return null;
  return homeCard(
    { month, receiptsMillions: receipts, spendingMillions: spending, borrowingMillions: borrowing },
    cardVersion(ons.releaseDate, ons.retrievedAt),
    PAGE_COPY.home.title,
  );
}

async function borrowingShare(): Promise<ShareCopy | null> {
  const ons = takeSnapshot("ons-psf", (await readSnapshot("ons-psf")).snapshot);
  if (!ons) return null;
  return borrowingCard(
    ons.data.financialYear,
    ons.data.bulletinSign.financialYearBorrowing,
    cardVersion(ons.releaseDate, ons.retrievedAt),
    PAGE_COPY.borrowing.title,
  );
}

async function debtShare(): Promise<ShareCopy | null> {
  const ons = takeSnapshot("ons-psf", (await readSnapshot("ons-psf")).snapshot);
  if (!ons) return null;
  return debtCard(
    ons.data.series.kse6?.latest?.period ?? null,
    ons.data.series.kse6?.latest?.value ?? null,
    ons.data.series.hf6x?.latest?.value ?? null,
    cardVersion(ons.releaseDate, ons.retrievedAt),
    PAGE_COPY.debt.title,
  );
}

async function debtInterestShare(): Promise<ShareCopy | null> {
  const ons = takeSnapshot("ons-psf", (await readSnapshot("ons-psf")).snapshot);
  const interest = ons?.data.series.nmfx?.latest;
  if (!ons || !interest) return null;
  const receipts = ons.data.series.jw2o?.latest;
  const same = receipts?.period === interest.period ? receipts.value : null;
  return debtInterestCard(interest.period, interest.value, perDayMillions(interest.value, interest.period), shareOfReceipts(interest.value, same), cardVersion(ons.releaseDate, ons.retrievedAt));
}

async function receiptsShare(): Promise<ShareCopy | null> {
  const hmrc = takeSnapshot("hmrc-receipts", (await readSnapshot("hmrc-receipts")).snapshot);
  if (!hmrc) return null;
  return receiptsCard(hmrc.data.annual.year, hmrc.data.annual.total, cardVersion(hmrc.releaseDate, hmrc.retrievedAt));
}

async function spendingShare(): Promise<ShareCopy | null> {
  const pesa = takeSnapshot("pesa", (await readSnapshot("pesa")).snapshot);
  if (!pesa) return null;
  const pounds = hundredPounds(spendingShares(pesa.data.functions.items, pesa.data.functions.totalServices));
  return spendingCard(
    pesa.data.functions.year,
    pesa.data.functions.totalServices,
    pesa.data.functions.totalManagedExpenditure,
    cardVersion(pesa.releaseDate, pesa.retrievedAt),
    pounds,
  );
}

export function headlinesFromSnapshots(input: {
  central: {
    currentLabel: string;
    gdp: { period: string; value: number }[];
    cpi: { period: string; value: number }[];
    borrowing: { period: string; value: number }[];
    bankRate: { period: string; current: number | null }[];
  } | null;
  efo: {
    eventDate: string | null;
    currentLabel: string | null;
    gdp: { points: { period: string; current: number | null }[] } | null;
    cpi: { points: { period: string; current: number | null }[] } | null;
    psnb: { points: { period: string; current: number | null }[] } | null;
  } | null;
  databank: { round?: string | null; series: { name: string; points: { year: string; outturn: number | null; forecast: number | null }[] }[] } | null;
}): ForecastHeadlines | null {
  const year = input.efo?.eventDate?.slice(0, 4) ?? input.central?.gdp[0]?.period ?? null;
  const fy = year ? `${year}-${String(Number(year) + 1).slice(2)}` : null;
  const gdp = asHeadline(input.central?.gdp[0] ?? firstCurrent(input.efo?.gdp?.points, year));
  const cpiFromCentral = input.central && gdp ? input.central.cpi.find((point) => point.period === gdp.period) : undefined;
  const cpi = asHeadline(cpiFromCentral ?? firstCurrent(input.efo?.cpi?.points, year));
  const bankPoint = input.central && gdp ? input.central.bankRate.find((point) => point.period === `${gdp.period}Q4` && point.current != null) : undefined;
  const bankRate = bankPoint?.current != null ? { period: bankPoint.period, value: bankPoint.current } : null;
  const borrowing = asHeadline(input.central?.borrowing[0] ?? firstCurrent(input.efo?.psnb?.points, fy));
  const label = input.central?.currentLabel ?? input.efo?.currentLabel;
  const debt = sameForecastVintage(label, input.databank?.round ?? null) ? debtHeadline(input.databank, fy) : null;
  if (!label) return null;
  if (!gdp && !cpi && !bankRate && !borrowing && !debt) return null;
  return { label, gdp, cpi, bankRate, borrowing, debt };
}

function sameForecastVintage(efoLabel: string | null | undefined, databankRound: string | null): boolean {
  const vintage = vintageLabel(databankRound);
  if (!efoLabel || !vintage) return false;
  return vintage.toLowerCase().includes(efoLabel.toLowerCase());
}

function debtHeadline(
  databank: { series: { name: string; points: { year: string; outturn: number | null; forecast: number | null }[] }[] } | null,
  fy: string | null,
): { period: string; value: number } | null {
  const debtSeries = seriesNamed(databank?.series, /^public sector net debt$/i);
  const matchedDebt = fy ? debtSeries?.points.find((point) => point.year === fy) : undefined;
  if (matchedDebt?.forecast != null) return { period: matchedDebt.year, value: matchedDebt.forecast };
  const fallbackDebt = firstForecast(debtSeries);
  return fallbackDebt ? { period: fallbackDebt.year, value: fallbackDebt.value } : null;
}

function asHeadline(point: { period: string; value?: number; current?: number | null } | null | undefined): { period: string; value: number } | null {
  if (!point) return null;
  const value = point.value ?? point.current;
  return value == null ? null : { period: point.period, value };
}

function firstCurrent(
  points: { period: string; current: number | null }[] | undefined,
  from: string | null,
): { period: string; current: number } | null {
  if (!points || !from) return null;
  const point = points.find((item) => item.period >= from && item.current != null);
  return point?.current != null ? { period: point.period, current: point.current } : null;
}

async function forecastsShare(): Promise<ShareCopy | null> {
  const [efoLoaded, obrLoaded] = await Promise.all([readSnapshot("budgets-obr"), readSnapshot("obr-databank")]);
  const efo = takeSnapshot("budgets-obr", efoLoaded.snapshot);
  const obr = takeSnapshot("obr-databank", obrLoaded.snapshot);
  const headlines = headlinesFromSnapshots({
    central: efo?.data.efo?.data?.central ?? null,
    efo: efo?.data.efo?.data ?? null,
    databank: obr?.data ?? null,
  });
  if (!headlines) return null;
  const card = forecastsCard(headlines, cardVersion(efo?.releaseDate, obr?.releaseDate, efo?.retrievedAt));
  return card ? { ...card, description: forecastsMetaDescription(headlines) } : null;
}

async function percentilesShare(): Promise<ShareCopy | null> {
  const loaded = takeSnapshot("hmrc-income-percentiles", (await readSnapshot("hmrc-income-percentiles")).snapshot);
  if (!loaded) return null;
  const latest = loaded.data.shares.years.find((row) => row.year === loaded.data.shares.latestYear);
  if (!latest) return null;
  return percentilesCard(
    loaded.data.shares.latestYear,
    latest.breakpoints.top50,
    latest.breakpoints.top1,
    latest.projected,
    cardVersion(loaded.releaseDate, loaded.retrievedAt),
  );
}

async function taxpayersShare(): Promise<ShareCopy | null> {
  const tax = takeSnapshot("hmrc-income-tax", (await readSnapshot("hmrc-income-tax")).snapshot);
  if (!tax?.data.payers.total) return null;
  const year = tax.data.payers.yearLabel.replace(" to ", "-").replace(/(\d{4})-(\d{4})/, (_, start: string, end: string) => `${start}-${end.slice(2)}`);
  return taxpayersCard(tax.data.payers.total / 1000, year, tax.data.shares.top1Percent, cardVersion(tax.releaseDate, tax.retrievedAt));
}

async function economyShare(): Promise<ShareCopy | null> {
  const obr = takeSnapshot("budgets-obr", (await readSnapshot("budgets-obr")).snapshot);
  const central = obr?.data.efo?.data?.central;
  if (!central) return null;
  return economyCard(central, cardVersion(obr?.releaseDate, obr?.retrievedAt));
}

async function taxShare(slug: string): Promise<ShareCopy | null> {
  const page = taxPage(slug);
  const hmrc = takeSnapshot("hmrc-receipts", (await readSnapshot("hmrc-receipts")).snapshot);
  if (!page || !hmrc) return null;
  const facts = taxFacts(page, hmrc.data.annualHistory);
  if (!facts) return null;
  const sentence = taxLede(facts);
  return { kicker: "HMRC", title: page.title, description: sentence, sentence, version: cardVersion(hmrc.releaseDate, hmrc.retrievedAt) };
}

async function eventShare(slug: string): Promise<ShareCopy | null> {
  const event = (await storyEvents()).find((item) => item.slug === slug);
  if (!event) return null;
  const { borrowing, versionStamp } = await loadYearAhead(event);
  return eventCard(eventLabel(event), borrowing?.fy ?? null, borrowing?.forecast ?? null, cardVersion(versionStamp));
}

async function explainedShare(slug: string): Promise<ShareCopy | null> {
  const obr = takeSnapshot("budgets-obr", (await readSnapshot("budgets-obr")).snapshot);
  const efo = obr?.data.efo?.data;
  if (!efo?.eventDate) return null;
  const event = (await storyEvents()).find((item) => item.slug === slug && item.date === efo.eventDate);
  if (!event) return null;
  const fy = financialYearOf(event.date);
  const point = efo.psnb?.points.find((item) => item.period === fy);
  const figures = explainedBorrowingFigures({ fy, psnb: point, central: efo.central });
  const sentence = explainedSentence({
    currentLabel: efo.currentLabel,
    previousLabel: efo.previousLabel,
    fy,
    current: figures.current,
    previous: figures.previous,
    date: event.date,
  });
  const card = explainedCard(eventLabel(event), sentence, cardVersion(obr?.releaseDate, obr?.retrievedAt, event.date));
  return { ...card, description: explainedMetaDescription(eventLabel(event), sentence) };
}
