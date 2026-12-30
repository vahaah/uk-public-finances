import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { FaqList } from "@/components/faq-list";
import { JumpTo } from "@/components/jump-to";
import { PersonalTaxNote } from "@/components/personal-tax-note";
import { RelatedPages } from "@/components/related-pages";
import { Breadcrumb, ChartFrame, DataTable, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, Stat, breadcrumbJsonLd, datasetJsonLd, faqPageJsonLd } from "@/components/blocks";
import { GOVUK_TAX_CALCULATOR } from "@/lib/faq";
import { formatBillions, formatPercent } from "@/lib/format";
import { taxpayersSentence } from "@/lib/headlines";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { laterStamp } from "@/lib/sitemap-entries";
import { shareCard } from "@/lib/share-card";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SITE_URL, SOURCES } from "@/lib/site";
import { DistributionalImpactFigure, DistributionalLevelsFigure } from "@/components/distributional-figures";

export async function generateMetadata() {
  const card = await shareCard("/taxpayers");
  return pageMeta({
    title: PAGE_COPY.taxpayers.title,
    description: card?.description ?? PAGE_COPY.taxpayers.description,
    path: "/taxpayers",
    og: card ? { kicker: card.kicker, title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

export default async function TaxpayersPage() {
  const [loaded, obrLoaded] = await Promise.all([readSnapshot("hmrc-income-tax"), readSnapshot("budgets-obr")]);
  const obr = takeSnapshot("budgets-obr", obrLoaded.snapshot);
  const distributional = obr?.data.distributional?.data ?? null;
  const snapshot = takeSnapshot("hmrc-income-tax", loaded.snapshot);
  const meta = SOURCES["hmrc-income-tax"];
  if (!snapshot) return <EmptySource name="HMRC income tax liabilities" />;
  const { payers, shares } = snapshot.data;
  const year = payers.yearLabel.replace(" to ", "-").replace(/(\d{4})-(\d{4})/, (_, start: string, end: string) => `${start}-${end.slice(2)}`);
  const totalPeople = payers.total == null ? null : payers.total / 1000;
  const answer = totalPeople == null ? `The number of income taxpayers for tax year ${year} is not available.` : taxpayersSentence(totalPeople, year, shares.top1Percent);
  const faqs = taxpayerFaq(answer, year, payers, shares);
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("UK income taxpayers and tax bands", "/taxpayers")} />
      <JsonLd data={faqPageJsonLd("/taxpayers", faqs)} />
      <JsonLd
        data={datasetJsonLd({
          path: "/taxpayers",
          name: "UK income taxpayers by marginal rate and share of tax",
          description:
            "HMRC projects the number of income taxpayers by marginal rate for tax year 2026-27, and the share of income tax liabilities paid by the top 1% and top 10%. The top 1% projection is indicative.",
          keywords: ["UK income taxpayers", "higher rate taxpayers", "top 1 percent tax"],
          temporalCoverage: "2026-04/2027-04",
          variableMeasured: ["Income taxpayers by marginal rate, thousands", "Top 1% and top 10% share of income tax"],
          dateModified: laterStamp(snapshot.releaseDate, obr?.releaseDate),
          sources: [{ id: "hmrc-income-tax", name: meta.title, url: snapshot.sourceUrl, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: snapshot.releaseDate }],
        })}
      />
      <Breadcrumb current="Income taxpayers" />
      <JumpTo
        links={[
          { href: "#answer", label: "How many pay" },
          { href: "#shares", label: "Who pays" },
          { href: "#by-rate", label: "By tax rate" },
          { href: "#questions", label: "Questions" },
          { href: "#percentiles", label: "Your percentile" },
          { href: "#where-it-goes", label: "Your own tax" },
          ...(distributional ? [{ href: "#households-by-income", label: "Households" }] : []),
        ]}
      />
      <PageIntro
        kicker="HMRC income tax"
        title="How many people pay income tax in the UK?"
        lede={
          <>
            <p id="answer">
              {answer}
              {payers.projected
                ? " Figures for this tax year are HMRC projections based on the Survey of Personal Incomes and the OBR's Economic and fiscal outlook. The top 1% projection is indicative."
                : ""}
            </p>
            <Reviewed updated={snapshot.releaseDate} reviewed={snapshot.retrievedAt} />
            <p id="percentiles" className="mt-3 scroll-mt-28 border border-neutral-200 p-4 dark:border-neutral-800">
              <Link className="font-medium underline decoration-neutral-500 underline-offset-4" href="/taxpayers/percentiles">
                Where do you sit among UK income taxpayers?
              </Link>
              <span className="mt-1 block">
                Enter a pre-tax income to see the HMRC percentile, the median, and the income at which the top 10%, 5% and 1% begin.
              </span>
            </p>
            <p className="mt-2">
              Cash income tax received is on{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxes/income-tax">
                income tax receipts
              </Link>{" "}
              and{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/receipts">
                tax receipts
              </Link>
              . Shares below are of income tax owed, ranked by income before tax.
            </p>
          </>
        }
      />
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <Stat
          label={`Income taxpayers, ${year}`}
          value={totalPeople == null ? "Not available" : `${totalPeople.toLocaleString("en-GB", { maximumFractionDigits: 1 })} million`}
          detail="HMRC projection of people paying UK income tax."
        />
      </div>
      <CiteShare
        sentence={answer}
        citation={`${answer} Source: ${meta.publisher}, Income Tax liabilities statistics. Via budget.vahaah.com/taxpayers.`}
        url={`${SITE_URL}/taxpayers`}
      />
      <PersonalTaxNote />
      {payers.projected ? (
        <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-neutral-300 px-3 py-1 text-xs dark:border-neutral-700">
          <span aria-hidden="true">◐</span> Projection: HMRC estimate for {year}
        </p>
      ) : null}
      <div id="shares" className="mb-3 grid scroll-mt-28 gap-3 sm:grid-cols-3">
        <Stat label="Share of income tax paid by the top 1%" value={shares.top1Percent == null ? "Not available" : formatPercent(shares.top1Percent)} detail="Top 1% of income taxpayers, ranked by income. HMRC marks this projection as indicative." />
        <Stat label="Share of income tax paid by the top 10%" value={shares.top10Percent == null ? "Not available" : formatPercent(shares.top10Percent)} detail="Top 10% of income taxpayers, ranked by income." />
        <Stat label="Total income tax liabilities" value={shares.totalTaxBillion == null ? "Not available" : formatBillions(shares.totalTaxBillion)} detail="Tax owed for the year. Differs from cash received." />
      </div>
      <ChartFrame
        id="by-rate"
        path="/taxpayers"
        title={`Income taxpayers by highest rate paid, tax year ${year}`}
        source={<SourceNote publisher={meta.publisher} title="Income Tax liabilities statistics" url={snapshot.data.attachmentUrl} releaseDate={snapshot.releaseDate} licenceUrl={meta.licenceUrl} sourceId="hmrc-income-tax" />}
      >
        <div
          className="flex h-8 items-stretch overflow-hidden rounded-sm"
          role="img"
          aria-label={payers.bands.map((band) => `${bandLabel(band.name)} ${formatPercent(payers.total ? (band.value / payers.total) * 100 : 0)}`).join(", ")}
        >
          {payers.bands.map((band, index) => {
            const share = payers.total ? (band.value / payers.total) * 100 : 0;
            return (
              <div
                key={band.name}
                className="bg-blue-700 dark:bg-blue-300"
                style={{ width: `${share}%`, opacity: [0.9, 0.75, 0.6, 0.45][index] ?? 0.45 }}
              />
            );
          })}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-800 dark:text-neutral-200">
          {payers.bands.map((band, index) => {
            const share = payers.total ? (band.value / payers.total) * 100 : 0;
            return (
              <li key={band.name} className="inline-flex items-center gap-1">
                <span className="inline-block size-2.5 bg-blue-700 dark:bg-blue-300" style={{ opacity: [0.9, 0.75, 0.6, 0.45][index] ?? 0.45 }} aria-hidden="true" />
                {bandLabel(band.name)} {formatPercent(share)}
              </li>
            );
          })}
        </ul>
        <DataTable
          caption={`Income taxpayers by highest rate paid, ${year}, HM Revenue & Customs`}
          columns={["Highest rate paid", "Taxpayers (thousands)", "Share"]}
          rows={payers.bands.map((band) => [
            bandLabel(band.name),
            band.value.toLocaleString("en-GB"),
            formatPercent(payers.total ? (band.value / payers.total) * 100 : 0),
          ])}
        />
      </ChartFrame>
      <section id="questions" className="mt-8 scroll-mt-28">
        <h2 className="mb-2 text-sm font-medium">Questions</h2>
        <FaqList items={faqs} />
      </section>
      {distributional ? (
        <section id="households-by-income" className="mt-8 scroll-mt-40 md:scroll-mt-28">
          <h2 className="mb-1 text-sm font-medium">Tax and spending by household income</h2>
          <p className="mb-3 max-w-[68ch] text-sm text-neutral-800 dark:text-neutral-200">
            HM Treasury&apos;s distributional analysis for {distributional.eventName} covers households rather than individual taxpayers, and includes welfare and public services as well as tax. The values are read from its published charts. More on the{" "}
            <Link className="underline underline-offset-4" href={`/budgets/${distributional.eventSlug}#households-by-income`}>
              {distributional.eventName} page
            </Link>
            .
          </p>
          <div className="grid gap-4">
            <DistributionalImpactFigure data={distributional} path="/taxpayers" />
            <DistributionalLevelsFigure data={distributional} path="/taxpayers" />
          </div>
        </section>
      ) : null}
      <RelatedPages
        links={[
          { href: "/taxpayers/percentiles", label: "Where you sit among UK income taxpayers" },
          { href: "/taxes/income-tax", label: "How much income tax HMRC collects" },
          { href: "/receipts", label: "UK tax receipts" },
        ]}
      />
    </>
  );
}

function taxpayerFaq(
  answer: string,
  year: string,
  payers: { bands: { name: string; value: number }[]; projected: boolean },
  shares: { top1Percent: number | null; top10Percent: number | null },
) {
  const bands = payers.bands.map((band) => `${bandLabel(band.name)} ${band.value.toLocaleString("en-GB")} thousand`).join(", ");
  return [
    { question: "How many people pay income tax in the UK?", answer },
    {
      question: "How many people pay the basic, higher and additional rates?",
      answer: `In ${year}, HMRC's breakdown by highest rate paid is ${bands}. Counts are in thousands of people.`,
    },
    {
      question: "What share of income tax does the top 1% pay?",
      answer:
        shares.top1Percent == null
          ? "The top 1% share is not in the loaded HMRC table."
          : `HMRC projects that the top 1% of income taxpayers pay ${formatPercent(shares.top1Percent)} of income tax in ${year}${shares.top10Percent == null ? "" : `, and the top 10% pay ${formatPercent(shares.top10Percent)}`}. The top 1% projection is indicative.`,
    },
    {
      question: "Are these income taxpayer figures a projection?",
      answer: payers.projected
        ? `Yes. The ${year} counts are an HMRC projection, not a count of tax records for that year. For the tax on a salary, use the GOV.UK income tax calculator.`
        : `The ${year} counts are HMRC's published taxpayer numbers. For the tax on a salary, use the GOV.UK income tax calculator.`,
      links: [{ href: GOVUK_TAX_CALCULATOR, label: "GOV.UK income tax calculator" }],
    },
  ];
}

function bandLabel(name: string): string {
  if (name === "Savers") return "Savers rate";
  return name.endsWith("rate") ? name : `${name} rate`;
}
