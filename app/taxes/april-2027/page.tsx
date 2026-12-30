import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { YearCompareBars } from "@/components/lazy-charts";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, DataTable, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, Stat, articleJsonLd, breadcrumbJsonLd } from "@/components/blocks";
import { formatDateLong } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { SITE_URL, SOURCES } from "@/lib/site";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import {
  APRIL_2027_PATH,
  formatMillion,
  formatPounds,
  formatRate,
  rateChartPoints,
  revenueChartPoints,
} from "@/lib/tax-april-2027";

const TITLE = "UK tax changes from 6 April 2027";
const DESCRIPTION =
  "Savings and property income tax rates, Inheritance Tax on unused pensions, and the rates that stay the same from 6 April 2027. From HM Treasury and HMRC.";

export const metadata = pageMeta({
  title: TITLE,
  description: DESCRIPTION,
  path: APRIL_2027_PATH,
  og: {
    kicker: "Tax",
    title: "6 April 2027 tax changes",
    detail: "Savings 24%, 44% and 49%. Main rates in England, Wales and Northern Ireland stay 20%, 40% and 45%.",
    alt: "UK tax changes from 6 April 2027, from HM Treasury Annex A and HMRC.",
  },
  keywords: ["April 2027 tax changes", "savings income tax", "property income tax", "Inheritance Tax pensions", "Self Assessment deadline"],
});

export default async function April2027TaxPage() {
  const loaded = await readSnapshot("hmt-tax-rates");
  const snapshot = takeSnapshot("hmt-tax-rates", loaded.snapshot);
  if (!snapshot) return <EmptySource name="April 2027 tax rates" detail="The reviewed rates snapshot is missing or failed its schema. Nothing is shown in place of a missing figure." />;
  const data = snapshot.data;
  const meta = SOURCES["hmt-tax-rates"];

  const tax = data.incomeTax;
  const iht = data.inheritanceTax;
  const nics = data.nationalInsurance;
  const annex = data.sources.annexA;
  const lede = `From 6 April 2027 the savings basic, higher and additional rates of Income Tax are ${formatRate(tax.savingsRates.y202728.basic)}, ${formatRate(tax.savingsRates.y202728.higher)} and ${formatRate(tax.savingsRates.y202728.additional)}. Property income uses the same three rates. In England, Wales and Northern Ireland the main rates on earnings and pensions stay at ${formatRate(tax.mainRates.y202728.basic)}, ${formatRate(tax.mainRates.y202728.higher)} and ${formatRate(tax.mainRates.y202728.additional)}. The Scottish Parliament sets separate rates and bands for Scottish taxpayers on earnings and pensions. The Personal Allowance stays at ${formatPounds(tax.personalAllowance.y202728)}.`;

  return (
    <>
      <JsonLd data={breadcrumbJsonLd("April 2027 tax changes", APRIL_2027_PATH, [{ href: "/receipts", label: "Tax and receipts" }])} />
      <JsonLd
        data={articleJsonLd({
          path: APRIL_2027_PATH,
          headline: TITLE,
          description: DESCRIPTION,
          datePublished: annex.updated ?? data.annexUpdated,
          dateModified: data.reviewed,
        })}
      />
      <Breadcrumb current="April 2027 tax changes" parents={[{ href: "/receipts", label: "Tax and receipts" }]} />
      <PageIntro
        kicker="HM Treasury and HMRC"
        title="What changes on 6 April 2027?"
        lede={
          <>
            <p>{lede}</p>
            <p className="mt-2">
              Most unused pension funds and pension death benefits enter the estate for Inheritance Tax for deaths on or after 6 April 2027. The online Self Assessment deadline for 2025-26 is 31 January 2027.
            </p>
            <Reviewed updated={data.annexUpdated} reviewed={data.reviewed} />
          </>
        }
      />
      <CiteShare
        sentence={lede}
        citation={`${lede} Source: HM Treasury, Budget 2026 Annex A, updated ${formatDateLong(data.annexUpdated)}. Via budget.vahaah.com${APRIL_2027_PATH}.`}
        url={`${SITE_URL}${APRIL_2027_PATH}`}
      />

      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Stat label="Savings basic rate, 2027-28" value={formatRate(tax.savingsRates.y202728.basic)} detail={`Was ${formatRate(tax.savingsRates.y202627.basic)} in 2026-27. Annex A.`} />
        <Stat label="Main basic rate, 2027-28" value={formatRate(tax.mainRates.y202728.basic)} detail="Unchanged in England, Wales and Northern Ireland. Scotland sets its own rates." />
        <Stat label="Personal Allowance, 2027-28" value={formatPounds(tax.personalAllowance.y202728)} detail="Unchanged from 2026-27. Annex A." />
      </div>

      <section className="mt-10">
        <h2 className="text-sm font-medium">Income Tax rates, 2026-27 and 2027-28</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          Annex A lists the main rates for non-savings, non-dividend, non-property income, including employment and pensions. Those main rates apply in England, Wales and Northern Ireland. The Scottish Parliament sets separate rates and bands for Scottish taxpayers on earnings and pensions. From April 2027, property rates are separated from the main rates. In 2026-27, property income is charged at the main rates. Savings rates apply across the UK. Property rates apply in England, Wales and Northern Ireland.
        </p>
        <DataTable
          caption="Income Tax rates, 2026-27 and 2027-28, HM Treasury"
          columns={["Rate", "2026-27", "2027-28"]}
          rows={[
            ["Main basic rate", formatRate(tax.mainRates.y202627.basic), formatRate(tax.mainRates.y202728.basic)],
            ["Main higher rate", formatRate(tax.mainRates.y202627.higher), formatRate(tax.mainRates.y202728.higher)],
            ["Main additional rate", formatRate(tax.mainRates.y202627.additional), formatRate(tax.mainRates.y202728.additional)],
            ["Savings basic rate", formatRate(tax.savingsRates.y202627.basic), formatRate(tax.savingsRates.y202728.basic)],
            ["Savings higher rate", formatRate(tax.savingsRates.y202627.higher), formatRate(tax.savingsRates.y202728.higher)],
            ["Savings additional rate", formatRate(tax.savingsRates.y202627.additional), formatRate(tax.savingsRates.y202728.additional)],
            ["Property basic rate", `${formatRate(tax.propertyRates.y202627.basic)} (main rate)`, formatRate(tax.propertyRates.y202728.basic)],
            ["Property higher rate", `${formatRate(tax.propertyRates.y202627.higher)} (main rate)`, formatRate(tax.propertyRates.y202728.higher)],
            ["Property additional rate", `${formatRate(tax.propertyRates.y202627.additional)} (main rate)`, formatRate(tax.propertyRates.y202728.additional)],
            ["Dividend ordinary rate", formatRate(tax.dividendRates.y202627.ordinary), formatRate(tax.dividendRates.y202728.ordinary)],
            ["Dividend upper rate", formatRate(tax.dividendRates.y202627.upper), formatRate(tax.dividendRates.y202728.upper)],
            ["Dividend additional rate", formatRate(tax.dividendRates.y202627.additional), formatRate(tax.dividendRates.y202728.additional)],
          ]}
        />
        <SourceNote publisher={annex.publisher} title={annex.title} url={annex.url} releaseDate={snapshot.releaseDate} licenceUrl={meta.licenceUrl} sourceId="hmt-tax-rates" />
      </section>

      <div className="mt-8">
        <ChartFrame
          id="april-2027-rates"
          path={APRIL_2027_PATH}
          title="Income Tax rates, 2026-27 against 2027-28"
          subtitle="Per cent. Main rates in England, Wales and Northern Ireland stay put. Savings and property rates move to 24%, 44% and 49%."
          source={<SourceNote publisher={annex.publisher} title="Annex A: rates and allowances" url={annex.url} releaseDate={annex.updated} licenceUrl="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" />}
        >
          <WhenVisible>
            <YearCompareBars points={rateChartPoints(data)} previousLabel="2026-27" currentLabel="2027-28" unit="pct" />
          </WhenVisible>
        </ChartFrame>
      </div>

      <section className="mt-10">
        <h2 className="text-sm font-medium">Allowances and bands</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          The Personal Allowance, Marriage Allowance, dividend allowance, Personal Savings Allowance and starting-rate limit for savings are unchanged. Married Couple’s Allowance and Blind Person’s Allowance rise with CPI. The Trading Allowance rises from {formatPounds(tax.tradingAllowance.y202627)} to {formatPounds(tax.tradingAllowance.y202728)}.
        </p>
        <DataTable
          caption="Income Tax allowances and bands, 2026-27 and 2027-28, HM Treasury"
          columns={["Allowance or band", "2026-27", "2027-28"]}
          rows={[
            ["Personal Allowance", formatPounds(tax.personalAllowance.y202627), formatPounds(tax.personalAllowance.y202728)],
            ["Basic-rate band", `${formatPounds(tax.bands.basic.from)} to ${formatPounds(tax.bands.basic.to)}`, `${formatPounds(tax.bands.basic.from)} to ${formatPounds(tax.bands.basic.to)}`],
            ["Higher-rate band", `${formatPounds(tax.bands.higher.from)} to ${formatPounds(tax.bands.higher.to)}`, `${formatPounds(tax.bands.higher.from)} to ${formatPounds(tax.bands.higher.to)}`],
            ["Additional rate from", `Over ${formatPounds(tax.bands.additionalOver)}`, `Over ${formatPounds(tax.bands.additionalOver)}`],
            ["Marriage Allowance", formatPounds(tax.marriageAllowance.y202627), formatPounds(tax.marriageAllowance.y202728)],
            ["Dividend allowance", formatPounds(tax.dividendAllowance.y202627), formatPounds(tax.dividendAllowance.y202728)],
            ["Personal Savings Allowance, basic rate", formatPounds(tax.personalSavingsAllowance.basic.y202627), formatPounds(tax.personalSavingsAllowance.basic.y202728)],
            ["Personal Savings Allowance, higher rate", formatPounds(tax.personalSavingsAllowance.higher.y202627), formatPounds(tax.personalSavingsAllowance.higher.y202728)],
            ["Starting-rate limit for savings", formatPounds(tax.startingRateLimit.y202627), formatPounds(tax.startingRateLimit.y202728)],
            ["Married Couple’s Allowance, maximum", formatPounds(tax.marriedCouplesAllowance.maximum.y202627), formatPounds(tax.marriedCouplesAllowance.maximum.y202728)],
            ["Blind Person’s Allowance", formatPounds(tax.blindPersonsAllowance.y202627), formatPounds(tax.blindPersonsAllowance.y202728)],
            ["Trading Allowance", formatPounds(tax.tradingAllowance.y202627), formatPounds(tax.tradingAllowance.y202728)],
            ["ISA subscription limit", formatPounds(data.isas.adult.y202627), formatPounds(data.isas.adult.y202728)],
          ]}
        />
        <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          The Pension Tax Allowance applies in 2027-28, 2028-29 and 2029-30. Annex A sets the full allowance up to {formatPounds(tax.pensionsTaxAllowance.fullUntil)} of income and withdraws it fully at {formatPounds(tax.pensionsTaxAllowance.removedAt)}, at £1 for every £{tax.pensionsTaxAllowance.withdrawnPerPound} above the eligibility threshold.
        </p>
        <SourceNote publisher={data.sources.ootlar.publisher} title={data.sources.ootlar.title} url={data.sources.ootlar.url} releaseDate={data.sources.ootlar.updated} licenceUrl="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" extra="Trading Allowance and Pension Tax Allowance" />
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-medium">Inheritance Tax and unused pensions</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          Annex A keeps the estate rate at {formatRate(iht.estateRate.y202728)}, the nil-rate band at {formatPounds(iht.nilRateBand.y202728)} and the residence nil-rate band at {formatPounds(iht.residenceNilRateBand.y202728)}. From 6 April 2027, HMRC will bring most unused pension funds and pension death benefits into the estate. Death-in-service benefits from a registered pension scheme stay out of scope. Personal representatives report and pay the tax. They may direct a scheme to withhold {iht.withholdPercent}% of taxable benefits for up to {iht.withholdMonths} months. The withholding rules do not apply to funds under {formatPounds(iht.fundsUnder)}.
        </p>
        <DataTable
          caption="Inheritance Tax rates, allowances and unused pensions, 2026-27 and 2027-28, HM Treasury and HM Revenue & Customs"
          columns={["Inheritance Tax", "2026-27", "2027-28"]}
          rows={[
            ["Estate rate", formatRate(iht.estateRate.y202627), formatRate(iht.estateRate.y202728)],
            ["Reduced rate, 10% or more to charity", formatRate(iht.charityRate.y202627), formatRate(iht.charityRate.y202728)],
            ["Chargeable lifetime transfers", formatRate(iht.lifetimeRate.y202627), formatRate(iht.lifetimeRate.y202728)],
            ["Nil-rate band", formatPounds(iht.nilRateBand.y202627), formatPounds(iht.nilRateBand.y202728)],
            ["Residence nil-rate band", formatPounds(iht.residenceNilRateBand.y202627), formatPounds(iht.residenceNilRateBand.y202728)],
            ["Unused pensions in the estate", "Generally outside the estate", "Most unused funds and death benefits included"],
          ]}
        />
        <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          HMRC estimates that of about {data.hmrcEstimates.pensionsEstatesWithWealth.toLocaleString("en-GB")} estates with inheritable pension wealth in 2027-28, {data.hmrcEstimates.pensionsNewlyLiable.toLocaleString("en-GB")} will have an Inheritance Tax liability where they previously would not, and {data.hmrcEstimates.pensionsPayMore.toLocaleString("en-GB")} will pay more. The average Inheritance Tax liability is expected to rise by about {formatPounds(data.hmrcEstimates.pensionsAverageIncrease)} when pension assets are included. Those estimates are static.
        </p>
        <SourceNote publisher={data.sources.pensionsIht.publisher} title={data.sources.pensionsIht.title} url={data.sources.pensionsIht.url} releaseDate={data.sources.pensionsIht.updated} licenceUrl="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" />
        <p className="mt-2 text-sm">
          <a className="underline decoration-neutral-500 underline-offset-4" href={data.sources.pensionsTechnical.url}>
            HMRC technical note 3, 16 December 2026
          </a>
          {" · "}
          <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxes/inheritance-tax">
            Inheritance Tax receipts
          </Link>
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-medium">National Insurance, Capital Gains Tax and other 6 April 2027 changes</h2>
        <DataTable
          caption="National Insurance, Capital Gains Tax and other tax changes, 2026-27 and 2027-28, HM Treasury and HM Revenue & Customs"
          columns={["Item", "2026-27", "2027-28"]}
          rows={[
            ["Class 1 Lower Earnings Limit, weekly", formatPounds(nics.lelWeekly.y202627), formatPounds(nics.lelWeekly.y202728)],
            ["Primary Threshold, weekly", formatPounds(nics.primaryThresholdWeekly.y202627), formatPounds(nics.primaryThresholdWeekly.y202728)],
            ["Secondary Threshold, weekly", formatPounds(nics.secondaryThresholdWeekly.y202627), formatPounds(nics.secondaryThresholdWeekly.y202728)],
            ["Upper Earnings Limit, weekly", formatPounds(nics.upperEarningsLimitWeekly.y202627), formatPounds(nics.upperEarningsLimitWeekly.y202728)],
            ["Employee Class 1, main rate", formatRate(nics.employeeMainRate.y202627), formatRate(nics.employeeMainRate.y202728)],
            ["Employer Class 1 rate", formatRate(nics.employerRate.y202627), formatRate(nics.employerRate.y202728)],
            ["Class 2 Small Profits Threshold", formatPounds(nics.class2SmallProfits.y202627), formatPounds(nics.class2SmallProfits.y202728)],
            ["Class 3 voluntary, weekly", formatPounds(nics.class3Weekly.y202627), formatPounds(nics.class3Weekly.y202728)],
            ["Capital Gains Tax, basic rate", formatRate(data.capitalGains.basicRate.y202627), formatRate(data.capitalGains.basicRate.y202728)],
            ["Capital Gains Tax, higher rate", formatRate(data.capitalGains.higherRate.y202627), formatRate(data.capitalGains.higherRate.y202728)],
            ["Annual exempt amount", formatPounds(data.capitalGains.annualExempt.y202627), formatPounds(data.capitalGains.annualExempt.y202728)],
            ["Business Asset Disposal Relief lifetime limit", formatPounds(data.capitalGains.badrLifetimeLimit.y202627), formatPounds(data.capitalGains.badrLifetimeLimit.y202728)],
            ["Founders’ Relief rate", "Not applicable", formatRate(data.capitalGains.foundersReliefRate)],
            ["Zero-emission company car, appropriate percentage", formatRate(data.companyCar.zeroEmissionPercent.y202627), formatRate(data.companyCar.zeroEmissionPercent.y202728)],
          ]}
        />
        <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          Founders’ Relief applies from 6 April 2027, at {formatRate(data.capitalGains.foundersReliefRate)} on up to {formatPounds(data.capitalGains.foundersReliefLifetimeLimit)} of lifetime qualifying gains. Employee and employer Class 1 rates stay at {formatRate(nics.employeeMainRate.y202728)} and {formatRate(nics.employerRate.y202728)}.
        </p>
        <p className="mt-2 text-sm">
          <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxes/national-insurance">
            National Insurance receipts
          </Link>
          {" · "}
          <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxes/income-tax">
            Income tax receipts
          </Link>
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-sm font-medium">Official revenue effects</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          Budget 2026 Table 6.1, certified by the Office for Budget Responsibility, scores the further 2 percentage point rise in savings and property rates. A plus figure is extra receipts. HMRC’s note on unused pensions uses the Autumn Budget 2024 costing, also certified by the OBR. These are scorecard effects, not cash receipts.
        </p>
        <DataTable
          caption="Budget scorecard revenue effects, 2027-28 to 2030-31, HM Treasury"
          columns={["Measure", "2027-28", "2028-29", "2029-30", "2030-31"]}
          rows={[
            data.revenue.savingsFurtherTwoPoints,
            data.revenue.propertyFurtherTwoPoints,
            data.revenue.pensionsInheritanceTax,
            data.revenue.tradingAllowance,
            data.revenue.badrLimit,
            data.revenue.foundersRelief,
            data.revenue.pensionsTaxAllowance,
          ].map((measure) => [
            measure.measure,
            ...["2027-28", "2028-29", "2029-30", "2030-31"].map((year) => formatMillion(measure.years.find((row) => row.year === year)?.million ?? null)),
          ])}
        />
        <p className="mt-3 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          HMRC estimates that around {data.hmrcEstimates.propertyTaxpayersPercent}% of taxpayers see an average tax rise of {formatPounds(data.hmrcEstimates.propertyAverageRise)} in 2027-28 from the property rates change, and around {data.hmrcEstimates.savingsTaxpayersPercent}% see an average rise of {formatPounds(data.hmrcEstimates.savingsAverageRise)} from the savings rates change.
        </p>
        <SourceNote publisher={data.sources.savingsProperty.publisher} title={data.sources.savingsProperty.title} url={data.sources.savingsProperty.url} releaseDate={data.sources.savingsProperty.updated} licenceUrl="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" extra="Certified by the OBR" />
      </section>

      <div className="mt-8">
        <ChartFrame
          id="april-2027-revenue"
          path={APRIL_2027_PATH}
          title="Savings and property rate costings, further 2 percentage points"
          subtitle="£ million. Budget 2026 Table 6.1, certified by the OBR. Positive is extra receipts."
          source={<SourceNote publisher="HM Treasury" title="Budget 2026, Table 6.1" url={data.sources.budget2026.url} releaseDate={data.sources.budget2026.updated} licenceUrl="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" extra="Certified by the Office for Budget Responsibility" />}
        >
          <WhenVisible>
            <YearCompareBars points={revenueChartPoints(data)} previousLabel="Savings income" currentLabel="Property income" unit="gbp" millions />
          </WhenVisible>
        </ChartFrame>
      </div>

      <section className="mt-10">
        <h2 className="text-sm font-medium">Self Assessment, 31 January 2027</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-800 dark:text-neutral-200">
          HMRC must receive an online Self Assessment return and any tax owed for {data.selfAssessment.taxYear} by 11:59pm on {formatDateLong(data.selfAssessment.onlineDeadline)}. Paper returns were due by {formatDateLong(data.selfAssessment.paperDeadline)}. To pay through a tax code, the online return must arrive by {formatDateLong(data.selfAssessment.taxCodeDeadline)}. The April 2027 rate changes apply to the following tax year, 2027-28.
        </p>
        <p className="mt-2 text-sm">
          <a className="underline decoration-neutral-500 underline-offset-4" href={data.sources.selfAssessment.url}>
            HMRC Self Assessment deadlines
          </a>
          {" · "}
          <Link className="underline decoration-neutral-500 underline-offset-4" href="/calendar">
            Fiscal calendar
          </Link>
        </p>
      </section>

      <RelatedPages
        links={[
          { href: "/taxes/income-tax", label: "Income tax receipts" },
          { href: "/taxes/national-insurance", label: "National Insurance receipts" },
          { href: "/taxes/inheritance-tax", label: "Inheritance Tax receipts" },
          { href: "/taxpayers", label: "Income taxpayers" },
          { href: "/calendar", label: "Fiscal calendar" },
          { href: "/receipts", label: "UK tax receipts" },
        ]}
      />
    </>
  );
}
