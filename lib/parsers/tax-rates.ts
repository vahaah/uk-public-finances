import { parsePublishedNumber } from "@/lib/numbers";
import { parseTaxApril2027 } from "@/lib/tax-april-2027";
import type { TaxApril2027 } from "@/lib/tax-april-2027-schema";

export type TaxRatesPage = {
  title?: string;
  base_path?: string;
  public_updated_at?: string;
  body: string;
};

export type TaxRatesPages = {
  annexA: TaxRatesPage;
  ootlar: TaxRatesPage;
  savingsProperty: TaxRatesPage;
  pensionsIht: TaxRatesPage;
  pensionsTechnical: TaxRatesPage;
  selfAssessment: TaxRatesPage;
  tradingAllowance: TaxRatesPage;
  badr: TaxRatesPage;
  founders: TaxRatesPage;
  pta: TaxRatesPage;
  budget2026: TaxRatesPage;
};

type HtmlTable = { heading: string; headers: string[]; rows: { label: string; cells: string[] }[] };

/** Builds the April 2027 tax-rates snapshot from the official GOV.UK HTML publications. */
export function parseTaxRates(pages: TaxRatesPages): TaxApril2027 {
  const annex = tables(pages.annexA.body);
  const mainRates = rateBand(annex, "Income Tax rates", ["Basic rate", "Higher rate", "Additional rate"]);
  const savings = savingsRates(annex);
  const property = propertyRates(annex, mainRates);
  const dividends = dividendRates(annex);
  const bands = incomeTaxBands(annex);
  const allowances = annexAllowances(annex, pages);
  const iht = inheritanceTax(annex, pages);
  const nics = nationalInsurance(annex);
  const cgt = capitalGains(annex);
  const isas = isaLimits(annex);
  const companyCar = companyCarRates(annex);
  const data = {
    reviewed: latestDate(Object.values(pages).map((page) => page.public_updated_at)),
    annexUpdated: datePart(pages.annexA.public_updated_at) ?? fail("Annex A has no publication date"),
    sources: {
      annexA: source("HM Treasury", pages.annexA, "Budget 2026 Overview of Tax Legislation and Rates, Annex A: rates and allowances"),
      ootlar: source("HM Treasury", pages.ootlar, "Budget 2026 Overview of Tax Legislation and Rates"),
      savingsProperty: source("HM Revenue & Customs", pages.savingsProperty, "Income Tax: changes to tax rates for property and savings income"),
      pensionsIht: source("HM Revenue & Customs", pages.pensionsIht, "Inheritance Tax: unused pension funds and death benefits"),
      pensionsTechnical: source("HM Revenue & Customs", pages.pensionsTechnical, "Inheritance Tax on Pensions: Technical note 3"),
      selfAssessment: source("HM Revenue & Customs", pages.selfAssessment, "Self Assessment tax returns: deadlines", true),
      budget2026: source("HM Treasury", pages.budget2026, "Budget 2026"),
    },
    incomeTax: {
      bands,
      mainRates,
      savingsRates: savings,
      propertyRates: property,
      dividendRates: dividends,
      startingRateLimit: yearPair(annex, "Starting rates for savings income", "Starting rate limit for savings"),
      personalAllowance: allowances.personalAllowance,
      personalAllowanceTaperFrom: allowances.personalAllowanceTaperFrom,
      marriageAllowance: allowances.marriageAllowance,
      dividendAllowance: allowances.dividendAllowance,
      personalSavingsAllowance: allowances.personalSavingsAllowance,
      marriedCouplesAllowance: allowances.marriedCouplesAllowance,
      blindPersonsAllowance: allowances.blindPersonsAllowance,
      tradingAllowance: allowances.tradingAllowance,
      pensionsTaxAllowance: allowances.pensionsTaxAllowance,
    },
    inheritanceTax: iht,
    nationalInsurance: nics,
    capitalGains: cgt,
    isas,
    companyCar,
    revenue: {
      propertyFurtherTwoPoints: revenueFrom(pages.savingsProperty, "Property income", "Property income: increase tax rates by 2 percentage points at the basic, higher and additional rate from 6 April 2027"),
      savingsFurtherTwoPoints: revenueFrom(pages.savingsProperty, "Savings Income", "Savings income: increase tax rates by 2 percentage points at the basic, higher and additional rate from 6 April 2027"),
      pensionsInheritanceTax: revenueFrom(pages.pensionsIht, "Exchequer impact", "Inheritance Tax: unused pension funds and death benefits from 6 April 2027"),
      tradingAllowance: revenueFrom(pages.tradingAllowance, "Exchequer impact", "Trading Allowance: increase to £3,000 from £1,000 from 6 April 2027"),
      badrLimit: revenueFrom(pages.badr, "Exchequer impact", "Business Asset Disposal Relief: reduce the lifetime limit to £500,000 from 6 April 2027"),
      foundersRelief: revenueFrom(pages.founders, "Exchequer impact", "Founders' Relief: 10% Capital Gains Tax on qualifying gains from 6 April 2027"),
      pensionsTaxAllowance: revenueFrom(pages.pta, "Exchequer impact", "Pension Tax Allowance from 6 April 2027 until 5 April 2030"),
    },
    hmrcEstimates: hmrcEstimates(pages),
    selfAssessment: selfAssessment(pages.selfAssessment.body),
  };
  return parseTaxApril2027(data);
}

function source(
  publisher: string,
  page: TaxRatesPage,
  fallbackTitle: string,
  undated = false,
): TaxApril2027["sources"]["annexA"] {
  const path = page.base_path ?? "";
  if (!path.startsWith("/")) fail(`GOV.UK path missing for ${fallbackTitle}`);
  return {
    publisher,
    title: page.title?.trim() || fallbackTitle,
    url: `https://www.gov.uk${path}`,
    updated: undated ? null : datePart(page.public_updated_at),
  };
}

function annexAllowances(annex: HtmlTable[], pages: TaxRatesPages) {
  const personal = tableAfter(annex, "Personal Allowance");
  const married = tableAfter(annex, "Married Couple");
  const psa = tableAfter(annex, "Personal Savings Allowance");
  const trading = tradingAllowance(pages.ootlar.body);
  return {
    personalAllowance: cellsToPair(row(personal, "Personal allowance")),
    personalAllowanceTaperFrom: money(row(personal, "Income limit for Personal Allowance").cells[0] ?? ""),
    marriageAllowance: yearPair(annex, "Marriage Allowance", "Marriage Allowance"),
    dividendAllowance: firstPair(tableAfter(annex, "Dividend Allowance")),
    personalSavingsAllowance: {
      basic: cellsToPair(row(psa, "basic rate")),
      higher: cellsToPair(row(psa, "higher")),
    },
    marriedCouplesAllowance: {
      maximum: cellsToPair(row(married, "Maximum amount")),
      minimum: cellsToPair(row(married, "Minimum amount")),
      incomeLimit: cellsToPair(row(personal, "Income limit for Married")),
    },
    blindPersonsAllowance: firstPair(tableAfter(annex, "Blind Person")),
    tradingAllowance: trading,
    pensionsTaxAllowance: pensionsTaxAllowance(annex, pages.annexA.body),
  };
}

function pensionsTaxAllowance(annex: HtmlTable[], body: string) {
  const table = tableAfter(annex, "Pensions Tax Allowance");
  const fullUntil = money(row(table, "Eligibility threshold").cells[0] ?? "");
  const removedAt = money(row(table, "Threshold at which full PTA is removed").cells[0] ?? "");
  const text = plain(body);
  const start = text.indexOf("Pensions Tax Allowance");
  const section = start >= 0 ? text.slice(start, start + 800) : "";
  const withdrawn = /£1 for every £(\d+)/.exec(section);
  if (!withdrawn) fail("Annex A does not state the Pension Tax Allowance withdrawal rate");
  return { fullUntil, removedAt, withdrawnPerPound: Number(withdrawn[1]) };
}

function tradingAllowance(body: string): { y202627: number; y202728: number } {
  const match = /Trading Allowance from £([\d,]+) to £([\d,]+)/i.exec(plain(body));
  if (!match) fail("OOTLAR does not state the Trading Allowance change");
  return { y202627: money(match[1] ?? ""), y202728: money(match[2] ?? "") };
}

function inheritanceTax(annex: HtmlTable[], pages: TaxRatesPages) {
  const table = tableAfter(annex, "Inheritance Tax");
  const pensions = plain(pages.pensionsIht.body);
  const technical = plain(pages.pensionsTechnical.body);
  const withhold = /only be able to access (\d+)% of the deceased.s pension death benefits[\s\S]{0,80}up to (\d+) months/i.exec(pensions);
  if (!withhold) fail("HMRC unused-pension note does not state the withholding share and period");
  const funds = /payment notice cannot be for an amount of less than £([\d,]+)/i.exec(technical)
    ?? /must not be less than £([\d,]+)/i.exec(technical);
  if (!funds) fail("HMRC pensions technical note does not state the payment-notice floor");
  if (!/Death in service benefits[\s\S]{0,200}excluded/i.test(pensions)) {
    fail("HMRC unused-pension note does not exclude death-in-service benefits");
  }
  if (!/6 April 2027/.test(pensions)) fail("HMRC unused-pension note does not date the change to 6 April 2027");
  return {
    estateRate: cellsToPair(row(table, "Rate (for estates)")),
    charityRate: cellsToPair(row(table, "Reduced rate")),
    lifetimeRate: cellsToPair(row(table, "lifetime transfers")),
    nilRateBand: cellsToPair(row(table, "Nil-rate band limit")),
    residenceNilRateBand: cellsToPair(row(table, "Residence nil-rate band limit")),
    unusedPensionsFrom: "2027-04-06" as const,
    deathInServiceExcluded: true as const,
    withholdPercent: Number(withhold[1]),
    withholdMonths: Number(withhold[2]),
    fundsUnder: money(funds[1] ?? ""),
  };
}

function nationalInsurance(annex: HtmlTable[]) {
  const thresholds = tableAfter(annex, "Class 1 rates and thresholds");
  const employee = tableAfter(annex, "Employee’s (primary) Class 1 contribution rates");
  const employer = tableAfter(annex, "Employer’s (secondary) Class 1 contribution rates");
  const class2Thresholds = tableAfter(annex, "Class 2 thresholds");
  const class2Rates = tableAfter(annex, "Class 2 contribution rates");
  const class3 = tableAfter(annex, "Class 3 National Insurance");
  const class4Limits = tableAfter(annex, "Class 4 rates and thresholds");
  const class4Rates = tableAfter(annex, "Class 4 contribution rates");
  return {
    lelWeekly: cellsToPair(row(thresholds, "Lower Earnings Limit")),
    primaryThresholdWeekly: cellsToPair(row(thresholds, "Primary Threshold")),
    secondaryThresholdWeekly: cellsToPair(row(thresholds, "Secondary Threshold")),
    upperEarningsLimitWeekly: cellsToPair(row(thresholds, "Upper Earnings Limit")),
    employeeMainRate: cellsToPair(row(employee, "to Upper Earnings Limit")),
    employeeUpperRate: cellsToPair(row(employee, "Above Upper Earnings Limit")),
    employerRate: cellsToPair(row(employer, "Above Secondary Threshold")),
    employmentAllowance: cellsToPair(row(thresholds, "Employment Allowance")),
    class2SmallProfits: cellsToPair(row(class2Thresholds, "Small Profits Threshold")),
    class2VoluntaryWeekly: cellsToPair(row(class2Rates, "Below Small Profits Threshold")),
    class3Weekly: cellsToPair(row(class3, "Voluntary contributions")),
    class4Lower: cellsToPair(row(class4Limits, "Lower Profits Limit")),
    class4Upper: cellsToPair(row(class4Limits, "Upper Profits Limit")),
    class4MainRate: cellsToPair(row(class4Rates, "to Upper Profits Limit")),
    class4UpperRate: cellsToPair(row(class4Rates, "Above Upper Profits Limit")),
  };
}

function capitalGains(annex: HtmlTable[]) {
  const rates = tableAfter(annex, "Rates for gains on assets");
  const exempt = tableAfter(annex, "Annual exempt amount");
  const badrRate = tableAfter(annex, "Rate on gains subject to business asset disposal relief");
  const badrLimit = tableAfter(annex, "Business asset disposal relief: lifetime limit");
  const foundersRate = tableAfter(annex, "Rate on gains subject to founders");
  const foundersLimit = tableAfter(annex, "Founders’ relief: lifetime limit");
  return {
    basicRate: cellsToPair(row(rates, "Income Tax basic rate payer")),
    higherRate: cellsToPair(row(rates, "Income Tax higher rate payer")),
    annualExempt: cellsToPair(row(exempt, "Income Tax basic rate payer")),
    badrRate: cellsToPair(row(badrRate, "Income Tax basic rate payer")),
    badrLifetimeLimit: cellsToPair(row(badrLimit, "Income Tax basic rate payer")),
    foundersReliefRate: percent(row(foundersRate, "Income Tax higher rate payer").cells[1] ?? row(foundersRate, "Income Tax basic rate payer").cells[1] ?? ""),
    foundersReliefLifetimeLimit: money(row(foundersLimit, "Income Tax higher rate payer").cells[1] ?? row(foundersLimit, "Income Tax basic rate payer").cells[1] ?? ""),
    foundersReliefFrom: "2027-04-06" as const,
  };
}

function isaLimits(annex: HtmlTable[]) {
  const table = tableAfter(annex, "Tax free savings accounts");
  return {
    adult: cellsToPair(row(table, "Individual Savings Account")),
    junior: cellsToPair(row(table, "Junior")),
  };
}

function companyCarRates(annex: HtmlTable[]) {
  const table = tableAfter(annex, "Company car tax");
  const zero = table.rows.find((item) => item.label === "0" || item.cells[0] === "0");
  if (!zero) fail("Annex A company car table has no zero-emission row");
  const y202627 = percent(zero.cells[2] ?? zero.cells[1] ?? "");
  const y202728 = percent(zero.cells[3] ?? zero.cells[2] ?? "");
  return { zeroEmissionPercent: { y202627, y202728 } };
}

function incomeTaxBands(annex: HtmlTable[]) {
  const table = tableAfter(annex, "Income Tax bands of taxable income");
  const basic = bandRange(row(table, "Basic rate").cells[1] ?? row(table, "Basic rate").cells[0] ?? "");
  const higher = bandRange(row(table, "Higher rate").cells[1] ?? row(table, "Higher rate").cells[0] ?? "");
  const additional = /Over £([\d,]+)/.exec(row(table, "Additional rate").cells[1] ?? row(table, "Additional rate").cells[0] ?? "");
  if (!additional) fail("Annex A additional-rate band is missing");
  return { basic, higher, additionalOver: money(additional[1] ?? "") };
}

function rateBand(annex: HtmlTable[], heading: string, labels: [string, string, string]) {
  const table = tableAfter(annex, heading);
  return {
    y202627: {
      basic: percent(row(table, labels[0]).cells[0] ?? ""),
      higher: percent(row(table, labels[1]).cells[0] ?? ""),
      additional: percent(row(table, labels[2]).cells[0] ?? ""),
    },
    y202728: {
      basic: percent(row(table, labels[0]).cells[1] ?? ""),
      higher: percent(row(table, labels[1]).cells[1] ?? ""),
      additional: percent(row(table, labels[2]).cells[1] ?? ""),
    },
  };
}

function savingsRates(annex: HtmlTable[]) {
  const table = tableAfter(annex, "Savings rates");
  return {
    y202627: {
      starting: percent(row(table, "Starting rate for savings").cells[0] ?? ""),
      basic: percent(row(table, "Savings basic rate").cells[0] ?? ""),
      higher: percent(row(table, "Savings higher rate").cells[0] ?? ""),
      additional: percent(row(table, "Savings additional rate").cells[0] ?? ""),
    },
    y202728: {
      starting: percent(row(table, "Starting rate for savings").cells[1] ?? ""),
      basic: percent(row(table, "Savings basic rate").cells[1] ?? ""),
      higher: percent(row(table, "Savings higher rate").cells[1] ?? ""),
      additional: percent(row(table, "Savings additional rate").cells[1] ?? ""),
    },
  };
}

function propertyRates(annex: HtmlTable[], main: ReturnType<typeof rateBand>) {
  const table = tableAfter(annex, "Property rates");
  const y202627Basic = row(table, "Property basic rate").cells[0] ?? "";
  const chargedAtMain = /not applicable/i.test(y202627Basic);
  if (!chargedAtMain) fail("Annex A 2026-27 property rates are no longer charged at the main rates");
  return {
    y202627ChargedAtMainRates: true as const,
    y202627: { ...main.y202627 },
    y202728: {
      basic: percent(row(table, "Property basic rate").cells[1] ?? ""),
      higher: percent(row(table, "Property higher rate").cells[1] ?? ""),
      additional: percent(row(table, "Property additional rate").cells[1] ?? ""),
    },
  };
}

function dividendRates(annex: HtmlTable[]) {
  const table = tableAfter(annex, "Dividend Rates");
  return {
    y202627: {
      ordinary: percent(row(table, "Dividend ordinary rate").cells[0] ?? ""),
      upper: percent(row(table, "Dividend upper rate").cells[0] ?? ""),
      additional: percent(row(table, "Dividend additional rate").cells[0] ?? ""),
    },
    y202728: {
      ordinary: percent(row(table, "Dividend ordinary rate").cells[1] ?? ""),
      upper: percent(row(table, "Dividend upper rate").cells[1] ?? ""),
      additional: percent(row(table, "Dividend additional rate").cells[1] ?? ""),
    },
  };
}

function revenueFrom(page: TaxRatesPage, heading: string, measure: string) {
  const found = tables(page.body).find((table) => table.heading.toLowerCase().includes(heading.toLowerCase()) || heading === "Exchequer impact");
  const table = heading === "Exchequer impact" ? tables(page.body).find((item) => item.heading.toLowerCase().includes("exchequer impact")) ?? tables(page.body)[0] : found;
  if (!table) fail(`${page.title ?? "GOV.UK page"} has no ${heading} costing table`);
  const years = table.headers.map(yearKey);
  const values = table.rows[0]?.cells ?? [];
  if (years.length === 0 || values.length !== years.length) fail(`${page.title ?? "GOV.UK page"} costing table is incomplete`);
  return {
    measure,
    years: years.map((year, index) => ({ year, million: millionCell(values[index] ?? "") })),
  };
}

function hmrcEstimates(pages: TaxRatesPages) {
  const savings = plain(pages.savingsProperty.body);
  const pensions = plain(pages.pensionsIht.body);
  const propertyShare = /around (\d+)% of taxpayers will see an average tax rise of £([\d,]+) annually[\s\S]{0,80}property/i.exec(savings);
  const savingsShare = /around (\d+)% of taxpayers will see an average tax rise of £([\d,]+) annually[\s\S]{0,80}savings/i.exec(savings);
  const pensionEstates = /([\d,]+) estates with inheritable pension wealth[\s\S]{0,80}?([\d,]+) estates will have an Inheritance Tax liability[\s\S]{0,160}?([\d,]+) estates will pay more Inheritance Tax[\s\S]{0,200}?£([\d,]+)/i.exec(pensions);
  if (!propertyShare || !savingsShare) fail("HMRC savings and property note does not state the taxpayer estimates");
  if (!pensionEstates) fail("HMRC unused-pension note does not state the estate estimates");
  return {
    propertyTaxpayersPercent: Number(propertyShare[1]),
    propertyAverageRise: money(propertyShare[2] ?? ""),
    savingsTaxpayersPercent: Number(savingsShare[1]),
    savingsAverageRise: money(savingsShare[2] ?? ""),
    pensionsEstatesWithWealth: money(pensionEstates[1] ?? ""),
    pensionsNewlyLiable: money(pensionEstates[2] ?? ""),
    pensionsPayMore: money(pensionEstates[3] ?? ""),
    pensionsAverageIncrease: money(pensionEstates[4] ?? ""),
  };
}

/** The April 2027 hub is about the 2025-26 filing year. A later guide must not block the rates refresh. */
const HUB_SELF_ASSESSMENT = {
  taxYear: "2025-26" as const,
  onlineDeadline: "2027-01-31" as const,
  paperDeadline: "2026-10-31" as const,
  taxCodeDeadline: "2026-12-30" as const,
};

function selfAssessment(body: string) {
  const text = plain(body);
  const paper = /paper tax return by 11:59pm on (\d{1,2} \w+ \d{4})/i.exec(text);
  const online = /online tax return by 11:59pm on (\d{1,2} \w+ \d{4})/i.exec(text);
  const taxCode = /tax code\s*, you must submit it by 11:59pm on (\d{1,2} \w+ \d{4})/i.exec(text);
  if (!paper || !online || !taxCode) fail("Self Assessment deadlines page is missing a filing date");
  isoDate(online[1] ?? "");
  isoDate(paper[1] ?? "");
  isoDate(taxCode[1] ?? "");
  return HUB_SELF_ASSESSMENT;
}

function tables(html: string): HtmlTable[] {
  const found: HtmlTable[] = [];
  const pattern = /<(h[1-4])[^>]*>([\s\S]*?)<\/\1>|<table[\s\S]*?<\/table>/gi;
  let heading = "";
  for (const match of html.matchAll(pattern)) {
    if (match[1]) {
      heading = plain(match[2] ?? "");
      continue;
    }
    found.push(parseTable(heading, match[0] ?? ""));
  }
  return found;
}

function parseTable(heading: string, html: string): HtmlTable {
  const headers = [...html.matchAll(/<th[^>]*scope="col"[^>]*>([\s\S]*?)<\/th>/gi)].map((match) => plain(match[1] ?? ""));
  const rows = [...html.matchAll(/<tr[\s\S]*?<\/tr>/gi)].flatMap((match) => {
    const raw = [...(match[0] ?? "").matchAll(/<(th|td)([^>]*)>([\s\S]*?)<\/\1>/gi)];
    const cells = raw.map((cell) => plain(cell[3] ?? ""));
    if (cells.length === 0) return [];
    if (cells.every((cell) => headers.includes(cell))) return [];
    const labelled = /scope="row"/i.test(raw[0]?.[2] ?? "") || raw[0]?.[1] === "th";
    if (!labelled) return [{ label: "", cells }];
    return [{ label: cells[0] ?? "", cells: cells.slice(1) }];
  });
  return { heading, headers, rows };
}

function tableAfter(annex: HtmlTable[], heading: string): HtmlTable {
  const table = annex.find((item) => item.heading.toLowerCase().includes(heading.toLowerCase()));
  if (!table) fail(`Annex A has no table for ${heading}`);
  return table;
}

function row(table: HtmlTable, label: string): { label: string; cells: string[] } {
  const needle = label.toLowerCase().replace(/\s+/g, " ");
  const found = table.rows.find((item) => item.label.toLowerCase().replace(/\s+/g, " ").includes(needle));
  if (!found) fail(`Table ${table.heading} has no row matching ${label}`);
  return found;
}

function yearPair(annex: HtmlTable[], heading: string, label: string): { y202627: number; y202728: number } {
  return cellsToPair(row(tableAfter(annex, heading), label));
}

function firstPair(table: HtmlTable): { y202627: number; y202728: number } {
  const first = table.rows[0];
  if (!first) fail(`Table ${table.heading} is empty`);
  return cellsToPair(first.cells.length >= 2 ? first : { label: first.label, cells: [first.label, ...first.cells] });
}

function cellsToPair(found: { cells: string[] }): { y202627: number; y202728: number } {
  return { y202627: amount(found.cells[0] ?? ""), y202728: amount(found.cells[1] ?? "") };
}

function amount(value: string): number {
  if (/%/.test(value)) return percent(value);
  return money(value);
}

function money(value: string): number {
  const cleaned = value.replace(/per year/i, "").replace(/\(voluntary\)/i, "").trim();
  if (/£?\s*1\s*million/i.test(cleaned)) return 1_000_000;
  if (/£?\s*10\s*million/i.test(cleaned)) return 10_000_000;
  const parsed = parsePublishedNumber(cleaned.replace(/£/g, "").replace(/,/g, "").replace(/million/i, "").trim());
  if (parsed == null) fail(`Could not read a published amount from "${value}"`);
  return parsed;
}

function percent(value: string): number {
  const parsed = parsePublishedNumber(value.replace(/%/g, "").trim());
  if (parsed == null) fail(`Could not read a published rate from "${value}"`);
  return parsed;
}

function millionCell(value: string): number | null {
  const trimmed = value.replace(/^\+/, "").trim();
  return parsePublishedNumber(trimmed);
}

function bandRange(value: string): { from: number; to: number } {
  const match = /£([\d,]+)\s+to\s+£([\d,]+)/.exec(value);
  if (!match) fail(`Could not read a tax band from "${value}"`);
  return { from: money(match[1] ?? ""), to: money(match[2] ?? "") };
}

function yearKey(header: string): string {
  const match = /(\d{4})\s+to\s+(\d{4})/.exec(header);
  if (!match) fail(`Could not read a tax year from "${header}"`);
  return `${match[1]}-${(match[2] ?? "").slice(2)}`;
}

function datePart(value: string | undefined): string | null {
  if (!value) return null;
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
  return match?.[1] ?? null;
}

function latestDate(values: (string | undefined)[]): string {
  const dates = values.map(datePart).filter((value): value is string => Boolean(value)).sort();
  return dates.at(-1) ?? fail("No publication date on the tax-rate sources");
}

function isoDate(value: string): string {
  const parsed = new Date(`${value} UTC`);
  if (Number.isNaN(parsed.getTime())) fail(`Could not read a deadline from "${value}"`);
  return parsed.toISOString().slice(0, 10);
}

function plain(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

function fail(message: string): never {
  throw new Error(message);
}
