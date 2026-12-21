import Link from "next/link";
import { notFound } from "next/navigation";

import { CiteShare } from "@/components/cite-share";
import { DownloadLink } from "@/components/download-link";
import { HistoryChart } from "@/components/lazy-charts";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, breadcrumbJsonLd, datasetJsonLd } from "@/components/blocks";
import { pageMeta } from "@/lib/meta";
import { priceBundle } from "@/lib/prices";
import { shareCard } from "@/lib/share-card";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SITE_URL, SOURCES } from "@/lib/site";
import { TAX_PAGES, taxAngle, taxBillions, taxFacts, taxLede, taxPage } from "@/lib/tax-story";

export function generateStaticParams(): { slug: string }[] {
  return TAX_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = taxPage(slug);
  if (!page) return pageMeta({ title: "Tax", description: "HMRC tax receipt.", path: `/taxes/${slug}` });
  const card = await shareCard(`/taxes/${slug}`);
  return pageMeta({
    title: page.title,
    description: card?.description ?? page.question,
    path: `/taxes/${slug}`,
    og: card ? { kicker: "HMRC", title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

export default async function TaxPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = taxPage(slug);
  if (!page) notFound();
  const [loaded, priceLoaded] = await Promise.all([readSnapshot("hmrc-receipts"), readSnapshot("ons-prices")]);
  const hmrc = takeSnapshot("hmrc-receipts", loaded.snapshot);
  const prices = takeSnapshot("ons-prices", priceLoaded.snapshot);
  const facts = hmrc ? taxFacts(page, hmrc.data.annualHistory) : null;
  if (!hmrc || !facts) return <EmptySource name={page.sourceName} />;
  const meta = SOURCES["hmrc-receipts"];
  const lede = taxLede(facts);
  const angle = taxAngle(facts, hmrc.data.annualHistory);
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(page.sourceName, `/taxes/${page.slug}`, [{ href: "/receipts", label: "Tax and receipts" }])} />
      <JsonLd
        data={datasetJsonLd({
          path: `/taxes/${page.slug}`,
          name: `HMRC ${page.sourceName} receipts`,
          description: lede,
          keywords: [page.sourceName, "HMRC receipts"],
          temporalCoverage: `${facts.points[0]?.year ?? facts.latest.year}/${facts.latest.year}`,
          variableMeasured: [`${page.sourceName}, £ million`],
          dateModified: hmrc.releaseDate,
          sources: [{ id: "hmrc-receipts", name: meta.title, url: hmrc.sourceUrl, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: hmrc.releaseDate }],
        })}
      />
      <Breadcrumb current={page.sourceName} parents={[{ href: "/receipts", label: "Tax and receipts" }]} />
      <PageIntro
        kicker="HM Revenue & Customs"
        title={page.question}
        lede={
          <>
            <p>{lede}</p>
            <p className="mt-2">{angle}</p>
            <Reviewed updated={hmrc.releaseDate} reviewed={hmrc.retrievedAt} />
          </>
        }
      />
      <CiteShare
        sentence={lede}
        citation={`${lede} Source: ${meta.publisher}, HMRC tax receipts, ${facts.latest.year}. Via budget.vahaah.com/taxes/${page.slug}.`}
        url={`${SITE_URL}/taxes/${page.slug}`}
      />
      <p className="mt-3 text-sm">
        <DownloadLink href="/receipts/csv" event="CSV download">
          Download all HMRC receipts (CSV)
        </DownloadLink>
      </p>
      <div className="mt-4">
        <ChartFrame
          id={`tax-${page.slug}`}
          path={`/taxes/${page.slug}`}
          title={`${page.sourceName}, cash received by HMRC`}
          subtitle="£bn, financial years. Cash, not the ONS accrued total."
          source={<SourceNote publisher={meta.publisher} title="HMRC tax and NICs receipts" url={hmrc.data.attachmentUrl} releaseDate={hmrc.releaseDate} licenceUrl={meta.licenceUrl} sourceId="hmrc-receipts" />}
        >
          <WhenVisible>
            <HistoryChart points={taxBillions(facts.points)} frequency="financial" unit="billion" name={page.sourceName} prices={prices ? priceBundle(prices.data) : null} gdp={false} showRange={false} />
          </WhenVisible>
        </ChartFrame>
      </div>
      <p className="mt-4 text-sm">
        All of HMRC’s cash receipts are on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/receipts">
          tax and receipts
        </Link>
        .
        {page.slug === "income-tax" ? (
          <>
            {" "}
            The number of people who pay is on{" "}
            <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxpayers">
              income taxpayers
            </Link>
            .
          </>
        ) : null}{" "}
        Rates and allowances from 6 April 2027 are on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxes/april-2027">
          April 2027 tax changes
        </Link>
        .
      </p>
      <RelatedPages
        links={[
          { href: "/receipts", label: "UK tax receipts" },
          { href: "/taxes/april-2027", label: "April 2027 tax changes" },
          { href: "/taxpayers", label: "How many people pay income tax" },
          { href: "/spending", label: "What the government spends on" },
        ]}
      />
    </>
  );
}
