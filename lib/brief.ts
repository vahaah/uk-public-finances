import { eventLabel } from "@/lib/budgets/events";
import { latestStory } from "@/lib/story";
import {
  formatBillions,
  formatDateLong,
  formatGbpFromMillions,
  formatMonthLong,
  formatPercent,
  formatRelease,
} from "@/lib/format";
import { economySentence } from "@/lib/headlines";
import { forecastFor, vintageLabel } from "@/lib/forecasts-view";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { DERIVED_LICENCE, SITE_URL } from "@/lib/site";

export async function renderLlms(full: boolean): Promise<string> {
  const [onsLoaded, hmrcLoaded, pesaLoaded, taxLoaded, boeLoaded, obrLoaded, efoLoaded] = await Promise.all([
    readSnapshot("ons-psf"),
    readSnapshot("hmrc-receipts"),
    readSnapshot("pesa"),
    readSnapshot("hmrc-income-tax"),
    readSnapshot("boe-yields"),
    readSnapshot("obr-databank"),
    readSnapshot("budgets-obr"),
  ]);
  const ons = takeSnapshot("ons-psf", onsLoaded.snapshot);
  const hmrc = takeSnapshot("hmrc-receipts", hmrcLoaded.snapshot);
  const pesa = takeSnapshot("pesa", pesaLoaded.snapshot);
  const tax = takeSnapshot("hmrc-income-tax", taxLoaded.snapshot);
  const boe = takeSnapshot("boe-yields", boeLoaded.snapshot);
  const obr = takeSnapshot("obr-databank", obrLoaded.snapshot);
  const efoSnapshot = takeSnapshot("budgets-obr", efoLoaded.snapshot);
  const central = efoSnapshot?.data.efo?.data?.central ?? null;
  const story = await latestStory();
  const vintage = vintageLabel(obr?.data.round ?? null);
  const psnb = obr?.data.series.find((item) => /net borrowing/i.test(item.name));
  const nextYear = psnb?.points.find((point) => point.outturn == null && point.forecast != null);
  const forecastLine = vintage
    ? `ONS outturn against the OBR's ${vintage}${nextYear?.forecast != null ? ` (borrowing forecast ${formatBillions(forecastFor(psnb, nextYear.year) ?? nextYear.forecast)} for ${nextYear.year})` : ""}.`
    : "ONS outturn. The OBR forecast is not loaded.";

  const latest: string[] = [];
  if (ons) {
    const month = ons.data.series.j5ii?.latest?.period;
    const borrowing = ons.data.bulletinSign.borrowingLatest;
    const year = ons.data.bulletinSign.financialYearBorrowing;
    const previous = ons.data.bulletinSign.previousFinancialYearBorrowing;
    const debt = ons.data.series.kse6?.latest?.value;
    const ratio = ons.data.series.hf6x?.latest?.value;
    const interest = ons.data.series.nmfx?.latest?.value;
    if (borrowing != null && month) {
      const yearBit =
        year != null && ons.data.financialYear
          ? `; ${formatGbpFromMillions(year)} in ${ons.data.financialYear.year} to ${formatMonthLong(ons.data.financialYear.through)}${previous == null ? "" : ` (${formatGbpFromMillions(previous)} a year earlier)`}`
          : "";
      latest.push(
        `- Public sector net borrowing: ${formatGbpFromMillions(borrowing)} in ${formatMonthLong(month)}${yearBit}. ONS, published ${formatDateLong(ons.releaseDate)}. Next release ${ons.data.series.j5ii?.nextRelease || "not stated"}.`,
      );
    }
    if (debt != null && ratio != null && month) {
      latest.push(
        `- Public sector net debt excluding public sector banks: ${formatGbpFromMillions(debt)} at end ${formatMonthLong(month)}, ${formatPercent(ratio)} of GDP. The ONS bulletin marks the latest month as provisional.`,
      );
    }
    if (interest != null && month) {
      latest.push(
        `- Central government net interest payable: ${formatGbpFromMillions(interest)} in ${formatMonthLong(month)}. ONS series NMFX, including the capital uplift on index-linked gilts.`,
      );
    }
  } else {
    latest.push("- Latest ONS figures are not available.");
  }
  if (hmrc) {
    latest.push(
      `- HMRC receipts: ${formatGbpFromMillions(hmrc.data.annual.total)} in ${hmrc.data.annual.year} (cash HMRC received, not the ONS accrued total).`,
    );
  }
  if (pesa) {
    const services = pesa.data.functions.totalServices;
    const tme = pesa.data.functions.totalManagedExpenditure;
    latest.push(
      `- Spending on services: ${services == null ? "not available" : formatBillions(services)} in ${pesa.data.functions.year}; total managed expenditure ${tme == null ? "not available" : formatBillions(tme)}. HM Treasury PESA table 4.2 and table 4.1.`,
    );
  }
  if (tax?.data.payers.total != null) {
    const millions = tax.data.payers.total / 1000;
    const share = tax.data.shares.top1Percent;
    latest.push(
      `- Income tax payers: ${millions.toLocaleString("en-GB", { maximumFractionDigits: 1 })} million in ${tax.data.payers.yearLabel}${tax.data.payers.projected ? " (HMRC projection)" : ""}${share == null ? "" : `; top 1% pay ${formatPercent(share)} of income tax`}.`,
    );
  }
  const economyLine = central ? economySentence(central) : null;
  if (economyLine) latest.push(`- ${economyLine} OBR, ${central?.currentLabel} Economic and fiscal outlook.`);
  if (boe) {
    const bank = boe.data.series.IUDBEDR.latest;
    const gilt = boe.data.series.IUDMNPY.latest;
    if (bank && gilt) {
      latest.push(
        `- Bank Rate ${formatPercent(bank.value, 2)} (${formatRelease(bank.date)}); 10-year nominal par gilt yield ${formatPercent(gilt.value, 2)} (${formatRelease(gilt.date)}). Bank of England.`,
      );
    }
  }

  const pages = [
    `- [Overview](${SITE_URL}/): headline borrowing, receipts, spending, debt and central government net interest from the latest ONS release.`,
    `- [Tax and receipts](${SITE_URL}/receipts): HMRC receipts by tax.`,
    `- [Income tax](${SITE_URL}/taxes/income-tax), [National Insurance](${SITE_URL}/taxes/national-insurance), [VAT](${SITE_URL}/taxes/vat), [corporation tax](${SITE_URL}/taxes/corporation-tax), [fuel duty](${SITE_URL}/taxes/fuel-duty), [inheritance tax](${SITE_URL}/taxes/inheritance-tax): one HMRC cash series each.`,
    `- [April 2027 tax changes](${SITE_URL}/taxes/april-2027): rates and allowances from 6 April 2027, from HM Treasury Annex A and HMRC.`,
    `- [2025-26](${SITE_URL}/review/2025-26): HMRC receipts, PESA spending on services and ONS borrowing for that financial year.`,
    `- [Spending](${SITE_URL}/spending): UK government spending breakdown by function, including each £100 of spending on services. Tax is not earmarked.`,
    `- [Borrowing](${SITE_URL}/borrowing): monthly public sector net borrowing and the financial year to date.`,
    `- [Debt and gilts](${SITE_URL}/debt): public sector net debt, the debt ratio, central government net interest, Bank Rate, gilt yields and the DMO portfolio.`,
    `- [Debt interest](${SITE_URL}/debt/interest): central government net interest in the latest month, per day, and as a share of receipts.`,
    `- [Public sector finances](${SITE_URL}/public-sector-finances): the latest ONS release in one paragraph.`,
    `- [Income taxpayers](${SITE_URL}/taxpayers): payers by band and the top 1% and top 10% shares.`,
    `- [Income taxpayer percentiles](${SITE_URL}/taxpayers/percentiles): look up an income against HMRC percentile points, the median, and the top 10%, 5% and 1%.`,
    `- [Forecasts](${SITE_URL}/forecasts): latest OBR budget forecast for GDP, inflation, Bank Rate, borrowing and debt. ${forecastLine}`,
    `- [OBR economy forecast](${SITE_URL}/forecasts/economy): GDP growth, CPI inflation, unemployment and Bank Rate from the latest Economic and fiscal outlook.`,
    ...(story
      ? [
          `- [${eventLabel(story.event)} explained](${SITE_URL}/budgets/${story.event.slug}/explained): the OBR's ${story.efo.currentLabel} forecast against ${story.efo.previousLabel} in charts: GDP growth, CPI inflation, household income, borrowing, debt interest, policy decisions by year, the tax burden, debt and past debt forecasts, and measures per event. Each chart has a CSV and a citation.`,
        ]
      : []),
    `- [Old money vs new](${SITE_URL}/old-money): revalue an amount with MNF2, L8GG, CPI, CPIH or RPI.`,
    `- [Fiscal calendar](${SITE_URL}/calendar): Budget, Spring Statement, OBR, ONS public sector finances, Self Assessment and 6 April 2027 tax dates, with an .ics feed.`,
    `- [Glossary](${SITE_URL}/glossary)`,
    `- [FAQ](${SITE_URL}/faq)`,
    `- [Methodology](${SITE_URL}/methodology): how files are checked, and how ONS borrowing is presented.`,
    `- [Data sources and licences](${SITE_URL}/data-sources)`,
  ];

  const updated = [ons?.releaseDate, hmrc?.releaseDate, pesa?.releaseDate, tax?.releaseDate, efoSnapshot?.releaseDate].filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  const lines = [
    "# Budget: UK public finances",
    "",
    updated ? `Last updated: ${formatDateLong(updated)}.` : "Last updated: not available.",
    "",
    `> Budget (${SITE_URL}) shows UK public finances from official statistics: receipts, spending, borrowing, debt, gilts and income taxpayers. Figures come from the ONS, HMRC, HM Treasury, the UK Debt Management Office, the Bank of England and, when a file is loaded, the OBR. Every chart names its publisher and publication date. It is independent and not a government site. ONS, HMRC, HM Treasury and OBR statistics are under the Open Government Licence v3.0. Bank of England and Debt Management Office figures keep their own terms. Sums, shares and the borrowing presentation on this site are ${DERIVED_LICENCE}. ${SITE_URL}/data-sources`,
    "",
    "## Latest figures",
    ...latest,
    "",
    "## Pages",
    ...pages,
    "",
    "## Data (JSON)",
    ...["ons-psf", "hmrc-receipts", "pesa", "hmrc-income-tax", "hmrc-income-percentiles", "hmt-tax-rates", "dmo-gilts", "boe-yields", "budgets-obr", "ofgem-cap"].map(
      (id) => `- ${SITE_URL}/api/snapshots/${id}`,
    ),
    "",
    "## Notes for answers",
    "- How borrowing and the current budget deficit are presented is explained once, on the methodology page. Do not invent a sign.",
    "- ONS current receipts (accrued, whole public sector) and HMRC receipts (cash received by HMRC) are different measures. Name which one you quote.",
    "- UK financial years run from 1 April to 31 March. Income tax uses the tax year, from 6 April to 5 April. HMRC 2026-27 taxpayer figures are a projection.",
    "- Central government net interest payable (ONS series NMFX) includes the capital uplift on index-linked gilts. It is not the whole public sector debt interest bill.",
    "- Gilts in issue are the DMO's nominal values, including the inflation uplift on index-linked gilts. The DMO publishes them in £ thousands; this site shows them in £bn. This is not public sector net debt.",
    "- OBR forecasts are labelled with their vintage (for example, March 2026 Economic and fiscal outlook). Name the vintage when you quote a forecast.",
    "- Real terms use the GDP deflator: calendar years are ONS series MNF2 and financial years are the average of L8GG quarters. Shares of GDP use BKTL. CPI is D7BT, CPIH is L522, RPI is CHAW. Do not fill a year the index does not publish.",
    "- Attribute a figure to its publisher (for example \"ONS, via Budget\"), and credit this site for a derived figure.",
    "",
    "## WebMCP",
    "In a browser that provides document.modelContext, this site registers read-only tools. An origin-trial token is sent only when WEBMCP_ORIGIN_TRIAL_TOKEN is set on the server.",
    "- get_latest_figures: receipts, spending, borrowing, debt and debt as a share of GDP, with the period and the ONS source. Positive borrowing is a deficit.",
    "- search_site: pages, the FAQ and the glossary, the same index as the search palette.",
    "- get_budget_event: the latest Budget's headline borrowing forecast, and links to the event page and the explained page.",
    "- get_chart_data: one chart id and its official series, with the publisher. Monthly charts are receipts-by-month (HMRC) and borrowing-by-month (ONS). by-month is not a chart id.",
    "snapshot, query and act come from the page's UI SDK bridge. act may open the search palette, choose a tab, period or series, or open a disclosure. It refuses anything else.",
    "",
    "## How to cite",
    "{Publisher}, {dataset}, via Budget (budget.vahaah.com/{page}), accessed {date}. The publisher's licence applies. Derived figures are CC BY 4.0.",
    "",
  ];

  if (full && ons) {
    lines.push(
      "## Series titles in the latest ONS file",
      ...Object.values(ons.data.series).map((series) => `- ${series.cdid}: ${series.title}`),
      "",
    );
  }

  return lines.join("\n");
}
