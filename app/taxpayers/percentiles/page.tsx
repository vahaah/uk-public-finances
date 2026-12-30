import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { FaqList } from "@/components/faq-list";
import { JumpTo } from "@/components/jump-to";
import { MultiLine } from "@/components/lazy-charts";
import { PercentileLookup } from "@/components/percentile-lookup";
import { PersonalTaxNote } from "@/components/personal-tax-note";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, DataTable, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, Stat, breadcrumbJsonLd, datasetJsonLd, faqPageJsonLd } from "@/components/blocks";
import { formatPercent, formatPounds } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { laterStamp } from "@/lib/sitemap-entries";
import { shareCard } from "@/lib/share-card";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SITE_URL, SOURCES } from "@/lib/site";

export async function generateMetadata() {
  const card = await shareCard("/taxpayers/percentiles");
  return pageMeta({
    title: PAGE_COPY.percentiles.title,
    description: card?.description ?? PAGE_COPY.percentiles.description,
    path: "/taxpayers/percentiles",
    keywords: ["UK income taxpayer percentile", "UK income percentiles", "top 1% income UK"],
    og: card ? { kicker: card.kicker, title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

export default async function PercentilesPage() {
  const loaded = await readSnapshot("hmrc-income-percentiles");
  const snapshot = takeSnapshot("hmrc-income-percentiles", loaded.snapshot);
  const meta = SOURCES["hmrc-income-percentiles"];
  if (!snapshot) return <EmptySource name="HMRC income tax percentiles" />;
  const { points, shares } = snapshot.data;
  const outturn = points.years.find((row) => row.year === points.latestYear);
  const latestShares = shares.years.find((row) => row.year === shares.latestYear);
  if (!outturn || !latestShares) return <EmptySource name="HMRC income tax percentiles" />;
  const firstProjected = shares.years.find((row) => row.projected)?.year ?? null;
  const median = latestShares.breakpoints.top50;
  const top10 = latestShares.breakpoints.top10;
  const top5 = latestShares.breakpoints.top5;
  const top1 = latestShares.breakpoints.top1;
  const lede = percentileLede(shares.latestYear, latestShares.projected, median, top10, top5, top1, latestShares.taxShares.top10, latestShares.taxShares.top1);
  const faqs = percentileFaq(shares.latestYear, latestShares.projected, median, top10, top1, latestShares.taxShares.top1, points.latestYear);
  const chartPoints = shares.years.map((row) => ({
    period: row.year,
    median: row.breakpoints.top50,
    top10: row.breakpoints.top10,
    top5: row.breakpoints.top5,
    top1: row.breakpoints.top1,
  }));
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd("Where you sit among UK income taxpayers", "/taxpayers/percentiles", [
          { href: "/taxpayers", label: "Income taxpayers" },
        ])}
      />
      <JsonLd data={faqPageJsonLd("/taxpayers/percentiles", faqs)} />
      <JsonLd
        data={datasetJsonLd({
          path: "/taxpayers/percentiles",
          name: "UK income taxpayer percentiles and income tax shares",
          description:
            "HMRC percentile points for total income before tax, and the income breakpoints and income tax shares of percentile groups of UK income taxpayers.",
          keywords: ["UK income taxpayer percentile", "HMRC percentile points", "top 1 percent income tax"],
          temporalCoverage: `${shares.years[0]?.year ?? "1999-00"}/${shares.latestYear}`,
          variableMeasured: [
            "Percentile points of total income before tax",
            "Income breakpoints for percentile groups",
            "Share of income tax paid by percentile group",
          ],
          dateModified: laterStamp(points.releaseDate, shares.releaseDate, snapshot.releaseDate),
          sources: [
            {
              id: "hmrc-income-percentiles",
              name: "Table 3.1a Percentile points from 1 to 99 for total income before and after tax",
              url: points.contentUrl,
              publisher: meta.publisher,
              licenceUrl: meta.licenceUrl,
              releaseDate: points.releaseDate,
            },
            {
              id: "hmrc-income-percentiles",
              name: "Table 2.4 Shares of total income tax liability",
              url: shares.contentUrl,
              publisher: meta.publisher,
              licenceUrl: meta.licenceUrl,
              releaseDate: shares.releaseDate,
            },
          ],
        })}
      />
      <Breadcrumb current="Income percentiles" parents={[{ href: "/taxpayers", label: "Income taxpayers" }]} />
      <JumpTo
        links={[
          { href: "#lookup", label: "Look up an income" },
          { href: "#breakpoints", label: "Breakpoints" },
          { href: "#history", label: "Since 1999-2000" },
          { href: "#questions", label: "Questions" },
          { href: "#caveats", label: "Coverage" },
        ]}
      />
      <PageIntro
        kicker="HMRC income tax"
        title="Where do you sit among UK income taxpayers?"
        lede={
          <>
            <p id="answer">{lede}</p>
            <Reviewed updated={snapshot.releaseDate} reviewed={snapshot.retrievedAt} />
          </>
        }
      />
      <CiteShare
        sentence={lede}
        citation={`${lede} Source: ${meta.publisher}, Table 2.4 and Table 3.1a. Via budget.vahaah.com/taxpayers/percentiles.`}
        url={`${SITE_URL}/taxpayers/percentiles`}
      />
      {latestShares.projected ? (
        <p className="mb-3 mt-4 inline-flex items-center gap-2 rounded-full border border-neutral-300 px-3 py-1 text-xs dark:border-neutral-700">
          <span aria-hidden="true">◐</span> Projection: HMRC estimate for {shares.latestYear}
        </p>
      ) : null}
      <section id="lookup" className="scroll-mt-28">
        <h2 className="mb-3 text-sm font-medium">Look up an income</h2>
        <PercentileLookup
          data={{
            outturnYear: points.latestYear,
            points: outturn.points,
            sharesYear: shares.latestYear,
            sharesProjected: latestShares.projected,
            breakpoints: latestShares.breakpoints,
            taxShares: latestShares.taxShares,
          }}
        />
      </section>
      <div id="breakpoints" className="mb-3 mt-8 grid scroll-mt-28 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={`Median income taxpayer, ${shares.latestYear}`} value={median == null ? "Not available" : formatPounds(median)} detail="Half of income taxpayers have income before tax at or below this point. Table 2.4." />
        <Stat label={`Top 10% starts at, ${shares.latestYear}`} value={top10 == null ? "Not available" : formatPounds(top10)} detail={latestShares.taxShares.top10 == null ? "Table 2.4 breakpoint." : `This group pays ${formatPercent(latestShares.taxShares.top10)} of income tax.`} />
        <Stat label={`Top 5% starts at, ${shares.latestYear}`} value={top5 == null ? "Not available" : formatPounds(top5)} detail={latestShares.taxShares.top5 == null ? "Table 2.4 breakpoint." : `This group pays ${formatPercent(latestShares.taxShares.top5)} of income tax.`} />
        <Stat label={`Top 1% starts at, ${shares.latestYear}`} value={top1 == null ? "Not available" : formatPounds(top1)} detail={latestShares.taxShares.top1 == null ? "Table 2.4 breakpoint. HMRC marks some top 1% figures as indicative." : `This group pays ${formatPercent(latestShares.taxShares.top1)} of income tax.`} />
      </div>
      <ChartFrame
        id="history"
        path="/taxpayers/percentiles"
        title="Income breakpoints for UK income taxpayers"
        subtitle="Median, top 10%, top 5% and top 1% of income taxpayers, ranked by total income before tax. Outturn years are solid. HMRC projections are dashed."
        source={
          <SourceNote
            publisher={meta.publisher}
            title="Table 2.4 Shares of total Income Tax liability"
            url={shares.attachmentUrl}
            releaseDate={shares.releaseDate}
            licenceUrl={meta.licenceUrl}
            sourceId="hmrc-income-percentiles"
          />
        }
      >
        <WhenVisible>
          <MultiLine
            points={chartPoints}
            series={[
              { key: "median", name: "Median" },
              { key: "top10", name: "Top 10%" },
              { key: "top5", name: "Top 5%" },
              { key: "top1", name: "Top 1%" },
            ]}
            unit="gbp"
            forecastFrom={firstProjected}
            forecastLabel="Projection"
          />
        </WhenVisible>
        <DataTable
          caption={`Income breakpoints for UK income taxpayers, ${shares.years[0]?.year ?? shares.latestYear} to ${shares.latestYear}, HM Revenue & Customs`}
          columns={["Tax year", "Median", "Top 10%", "Top 5%", "Top 1%", "Basis"]}
          rows={shares.years.map((row) => [
            row.year,
            money(row.breakpoints.top50),
            money(row.breakpoints.top10),
            money(row.breakpoints.top5),
            money(row.breakpoints.top1),
            row.projected ? "Projection" : "Outturn",
          ])}
        />
      </ChartFrame>
      <section id="questions" className="mt-8 scroll-mt-28">
        <h2 className="mb-2 text-sm font-medium">Questions</h2>
        <FaqList items={faqs} />
      </section>
      <section id="caveats" className="mt-8 max-w-[68ch] scroll-mt-28 text-sm leading-6 text-neutral-800 dark:text-neutral-200">
        <h2 className="mb-2 text-sm font-medium text-neutral-950 dark:text-white">Coverage</h2>
        <p>
          These tables cover income taxpayers only, not every UK adult. They count taxable income: earnings, savings and dividends assessable for tax. Some income that is not taxed, including some social security benefits and ISA savings, is left out. The Survey of Personal Incomes does not include people with no income tax liability.
        </p>
        <p className="mt-2">
          Table 3.1a gives percentile points 1 to 99 for outturn years. Table 2.4 gives the median and the top 10%, 5% and 1% breakpoints, and the share of income tax paid by those groups, including HMRC projections. Figures for 2008-09 are not available. Comparisons over time can be affected by methodology changes, including the 2018-19 revision to SPI grossing factors.
        </p>
        <p className="mt-2">
          This tool does not calculate a personal tax bill. For that, use the{" "}
          <a className="underline decoration-neutral-500 underline-offset-4" href="https://www.gov.uk/estimate-income-tax">
            GOV.UK income tax calculator
          </a>
          . Counts of taxpayers by rate are on{" "}
          <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxpayers">
            income taxpayers
          </Link>
          .
        </p>
      </section>
      <PersonalTaxNote />
      <RelatedPages
        links={[
          { href: "/taxpayers", label: "How many people pay income tax" },
          { href: "/receipts", label: "UK tax receipts" },
        ]}
      />
    </>
  );
}

function percentileLede(
  year: string,
  projected: boolean,
  median: number | null,
  top10: number | null,
  top5: number | null,
  top1: number | null,
  top10Share: number | null,
  top1Share: number | null,
): string {
  const basis = projected ? "HMRC projects" : "HMRC reports";
  const bits = [
    median == null ? null : `the median income taxpayer at ${formatPounds(median)}`,
    top10 == null ? null : `the top 10% starting at ${formatPounds(top10)}`,
    top5 == null ? null : `the top 5% at ${formatPounds(top5)}`,
    top1 == null ? null : `the top 1% at ${formatPounds(top1)}`,
  ].filter((bit): bit is string => bit != null);
  const shares = [
    top10Share == null ? null : `the top 10% pay ${formatPercent(top10Share)} of income tax`,
    top1Share == null ? null : `the top 1% pay ${formatPercent(top1Share)}`,
  ].filter((bit): bit is string => bit != null);
  return `${basis} ${bits.join(", ")} in ${year}${shares.length ? `. In that year ${shares.join(", and ")}` : ""}.`;
}

function percentileFaq(
  year: string,
  projected: boolean,
  median: number | null,
  top10: number | null,
  top1: number | null,
  top1Share: number | null,
  outturnYear: string,
) {
  return [
    {
      question: "Where do I sit among UK income taxpayers?",
      answer: `Enter a pre-tax income. The percentile uses HMRC Table 3.1a for ${outturnYear}. The median and the top 10%, 5% and 1% breakpoints use Table 2.4 for ${year}${projected ? ", which is an HMRC projection" : ""}.`,
    },
    {
      question: "What income puts someone in the top 10% or top 1%?",
      answer:
        top10 == null || top1 == null
          ? "The Table 2.4 breakpoints are not in the loaded snapshot."
          : `In ${year}, HMRC ${projected ? "projects" : "reports"} that the top 10% of income taxpayers starts at ${formatPounds(top10)} and the top 1% starts at ${formatPounds(top1)}${median == null ? "" : `. The median is ${formatPounds(median)}`}.`,
    },
    {
      question: "Does this cover every UK adult?",
      answer:
        "No. HMRC’s tables cover income taxpayers only, ranked by taxable income. People with no income tax liability are not in the distribution. This page does not calculate a personal tax bill.",
    },
    {
      question: "What share of income tax does the top 1% pay?",
      answer:
        top1Share == null
          ? "The top 1% share is not in the loaded HMRC table."
          : `HMRC ${projected ? "projects" : "reports"} that the top 1% of income taxpayers pay ${formatPercent(top1Share)} of income tax in ${year}.`,
    },
  ];
}

function money(value: number | null): string {
  return value == null ? "Not available" : formatPounds(value);
}
