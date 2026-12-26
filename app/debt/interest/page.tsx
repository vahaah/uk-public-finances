import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { HistoryChart } from "@/components/lazy-charts";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, Stat, breadcrumbJsonLd, datasetJsonLd } from "@/components/blocks";
import { perDayMillions, shareOfReceipts } from "@/lib/debt-interest";
import { formatGbpFromMillions, formatMillions, formatMonthLong, formatPercent } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { priceBundle } from "@/lib/prices";
import { shareCard } from "@/lib/share-card";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SITE_URL, SOURCES } from "@/lib/site";

export async function generateMetadata() {
  const card = await shareCard("/debt/interest");
  return pageMeta({
    title: PAGE_COPY.debtInterest.title,
    description: card?.description ?? PAGE_COPY.debtInterest.description,
    path: "/debt/interest",
    og: card ? { kicker: card.kicker, title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

export default async function DebtInterestPage() {
  const [loaded, priceLoaded] = await Promise.all([readSnapshot("ons-psf"), readSnapshot("ons-prices")]);
  const ons = takeSnapshot("ons-psf", loaded.snapshot);
  const prices = takeSnapshot("ons-prices", priceLoaded.snapshot);
  const meta = SOURCES["ons-psf"];
  const interest = ons?.data.series.nmfx?.latest ?? null;
  const receipts = ons?.data.series.jw2o?.latest ?? null;
  const sameReceipts = interest && receipts?.period === interest.period ? receipts.value : null;
  const perDay = interest ? perDayMillions(interest.value, interest.period) : null;
  const share = interest ? shareOfReceipts(interest.value, sameReceipts) : null;
  const sentence =
    interest && perDay != null
      ? `Central government debt interest was ${formatGbpFromMillions(interest.value)} in ${formatMonthLong(interest.period)}, ${formatMillions(perDay)} a day${share == null ? "" : `, ${formatPercent(share)} of receipts that month`}.`
      : null;
  if (!ons || !sentence || !interest) return <EmptySource name="ONS debt interest" />;
  const months = ons.data.series.nmfx?.months ?? [];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("Debt interest", "/debt/interest", [{ href: "/debt", label: "Debt" }])} />
      <JsonLd
        data={datasetJsonLd({
          path: "/debt/interest",
          name: "UK central government debt interest",
          description: sentence,
          keywords: ["UK debt interest", "debt interest per day"],
          temporalCoverage: `${months[0]?.period ?? interest.period}/${interest.period}`,
          variableMeasured: ["Central government net interest payable (NMFX)", "Interest per day", "Share of current receipts"],
          dateModified: ons.releaseDate,
          sources: [{ id: "ons-psf", name: meta.title, url: ons.sourceUrl, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: ons.releaseDate }],
        })}
      />
      <Breadcrumb current="Debt interest" parents={[{ href: "/debt", label: "Debt" }]} />
      <PageIntro
        kicker="Office for National Statistics"
        title="How much is UK debt interest?"
        lede={
          <>
            <p>{sentence} The daily figure divides that month’s total by the number of days in the month. It is central government net interest payable, ONS series NMFX, including the capital uplift on index-linked gilts.</p>
            <Reviewed updated={ons.releaseDate} reviewed={ons.retrievedAt} />
          </>
        }
      />
      <CiteShare
        sentence={sentence}
        citation={`${sentence} Source: ${meta.publisher}, NMFX${share == null ? "" : " and JW2O"}, published ${ons.releaseDate ?? ""}. The daily figure is derived. Via budget.vahaah.com/debt/interest.`}
        url={`${SITE_URL}/debt/interest`}
      />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label={`Interest in ${formatMonthLong(interest.period)}`} value={formatGbpFromMillions(interest.value)} detail="NMFX, central government net interest payable." />
        <Stat label="A day, that month" value={perDay == null ? "Not available" : formatMillions(perDay)} detail="The monthly total divided by the days in the month." />
        <Stat label="Share of receipts" value={share == null ? "Not available" : formatPercent(share)} detail="Same month, ONS current receipts (JW2O)." />
      </div>
      <div className="mt-4">
        <ChartFrame
          id="debt-interest"
          path="/debt/interest"
          title="Central government net interest payable"
          subtitle="£bn a month. Includes the capital uplift on index-linked gilts."
          source={<SourceNote publisher={meta.publisher} title="Public sector finances, series NMFX" url={ons.sourceUrl} releaseDate={ons.releaseDate} licenceUrl={meta.licenceUrl} sourceId="ons-psf" />}
        >
          <WhenVisible>
            <HistoryChart
              points={months.map((point) => ({ period: point.period, value: point.value / 1000 }))}
              frequency="month"
              unit="billion"
              name="Net interest"
              prices={prices ? priceBundle(prices.data) : null}
              gdp={false}
              showRange={false}
            />
          </WhenVisible>
        </ChartFrame>
      </div>
      <p className="mt-4 text-sm">
        Debt in pounds and as a share of GDP is on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/debt">
          UK national debt
        </Link>
        . Borrowing is on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/borrowing">
          UK government borrowing
        </Link>
        . The OBR path is on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts">
          forecasts
        </Link>
        . Spending by function, which counts debt interest inside general public services, is on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/spending">
          spending
        </Link>
        .
      </p>
      <RelatedPages
        links={[
          { href: "/debt", label: "UK national debt" },
          { href: "/borrowing", label: "UK government borrowing" },
          { href: "/forecasts", label: "OBR forecast" },
          { href: "/spending", label: "What the government spends on" },
        ]}
      />
    </>
  );
}
