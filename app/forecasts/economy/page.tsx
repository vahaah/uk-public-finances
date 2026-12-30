import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { Disclosure } from "@/components/disclosure";
import { DownloadLink } from "@/components/download-link";
import { LongRunLine } from "@/components/lazy-charts";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, DataTable, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, breadcrumbJsonLd, datasetJsonLd } from "@/components/blocks";
import type { CentralForecast } from "@/lib/budgets/economy-forecast";
import { economySentence } from "@/lib/headlines";
import { formatBillions, formatPercent } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { laterStamp } from "@/lib/sitemap-entries";
import { shareCard } from "@/lib/share-card";
import { SITE_URL, SOURCES } from "@/lib/site";
import { readSnapshot, takeSnapshot } from "@/lib/store";

export async function generateMetadata() {
  const card = await shareCard("/forecasts/economy");
  return pageMeta({
    title: PAGE_COPY.economy.title,
    description: card?.description ?? PAGE_COPY.economy.description,
    path: "/forecasts/economy",
    og: card ? { kicker: card.kicker, title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

export default async function EconomyForecastPage() {
  const loaded = await readSnapshot("budgets-obr");
  const obr = takeSnapshot("budgets-obr", loaded.snapshot);
  const central = obr?.data.efo?.data?.central ?? null;
  const meta = SOURCES["budgets-obr"];
  const sentence = central ? economySentence(central) : null;
  const modified = laterStamp(obr?.releaseDate, obr?.data.efo?.data?.eventDate);
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("OBR economy forecast", "/forecasts/economy", [{ href: "/forecasts", label: "Forecasts" }])} />
      {central && sentence ? (
        <JsonLd
          data={datasetJsonLd({
            path: "/forecasts/economy",
            name: "OBR forecast for GDP, CPI inflation, unemployment and Bank Rate",
            description: sentence,
            keywords: ["OBR GDP forecast", "OBR inflation forecast", "OBR interest rate forecast", "UK unemployment forecast"],
            temporalCoverage: coverage(central),
            variableMeasured: ["Real GDP growth", "CPI inflation", "LFS unemployment rate", "Bank Rate", "Public sector net borrowing"],
            dateModified: modified,
            sources: [{ id: "budgets-obr", name: meta.title, url: obr?.sourceUrl ?? meta.page, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: obr?.releaseDate ?? null }],
          })}
        />
      ) : null}
      <Breadcrumb current="Economy forecast" parents={[{ href: "/forecasts", label: "Forecasts" }]} />
      <PageIntro
        kicker="Office for Budget Responsibility"
        title="What does the OBR forecast for growth, inflation and interest rates?"
        lede={
          <>
            <p>{sentence ?? "The OBR economy forecast is not loaded yet."}</p>
            <p className="mt-2">
              Borrowing against the same forecast is on{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts">
                the OBR borrowing forecast
              </Link>
              . Each Budget&apos;s page is under{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/budgets">
                Budgets
              </Link>
              .
            </p>
            <Reviewed updated={obr?.releaseDate ?? obr?.data.efo?.data?.eventDate ?? null} reviewed={obr?.retrievedAt ?? null} />
          </>
        }
      />
      {central && sentence && obr ? (
        <>
          <CiteShare sentence={sentence} citation={`${sentence} Source: ${meta.publisher}, ${central.currentLabel} Economic and fiscal outlook, Table 2.3 and the interest-rate chart. Via budget.vahaah.com/forecasts/economy.`} url={`${SITE_URL}/forecasts/economy`} />
          <p className="mt-3 text-sm">
            <DownloadLink href="/forecasts/economy/csv" event="CSV download">
              Download the forecast (CSV)
            </DownloadLink>
          </p>
          <div className="mt-6 grid grid-cols-1 gap-4">
            <ForecastChart id="economy-gdp" title={`Real GDP growth, ${central.currentLabel} forecast`} points={central.gdp} source={sourceNote(meta, obr.sourceUrl, obr.releaseDate, "Table 2.3, real GDP growth")} />
            <ForecastChart id="economy-cpi" title={`CPI inflation, ${central.currentLabel} forecast`} points={central.cpi} source={sourceNote(meta, obr.sourceUrl, obr.releaseDate, "Table 2.3, CPI inflation")} />
            <ForecastChart id="economy-unemployment" title={`LFS unemployment rate, ${central.currentLabel} forecast`} points={central.unemployment} source={sourceNote(meta, obr.sourceUrl, obr.releaseDate, "Table 2.3, unemployment rate")} />
            <ChartFrame
              id="economy-bank-rate"
              path="/forecasts/economy"
              title={`Bank Rate, ${central.currentLabel} forecast`}
              subtitle="Per cent, quarterly. The dashed line is the previous forecast where the chart publishes one."
              source={sourceNote(meta, obr.sourceUrl, obr.releaseDate, "Chart: Interest rates, Bank Rate")}
            >
              <WhenVisible>
                <LongRunLine
                  points={recentQuarters(central).flatMap((point) => (point.current == null ? [] : [{ period: point.period, value: point.current }]))}
                  previous={recentQuarters(central).flatMap((point) => (point.previous == null ? [] : [{ period: point.period, value: point.previous }]))}
                  previousName={central.previousLabel ?? "Previous forecast"}
                  unit="pct"
                  name={central.currentLabel}
                  forecastFrom={central.gdp[0] ? `${central.gdp[0].period}Q1` : null}
                />
              </WhenVisible>
            </ChartFrame>
          </div>
          <Disclosure summary="Show the forecast table">
            <DataTable
              caption={`GDP growth, CPI inflation, unemployment and public sector net borrowing, ${central.gdp[0]?.period ?? ""} to ${central.gdp.at(-1)?.period ?? ""}, ${central.currentLabel}, Office for Budget Responsibility`}
              columns={["Year", "GDP growth", "CPI inflation", "Unemployment", "Borrowing"]}
              rows={central.gdp.map((point) => {
                const cpi = central.cpi.find((item) => item.period === point.period)?.value;
                const unemployment = central.unemployment.find((item) => item.period === point.period)?.value;
                return [point.period, formatPercent(point.value), cpi == null ? "—" : formatPercent(cpi), unemployment == null ? "—" : formatPercent(unemployment), borrowingCell(central, point.period)];
              })}
            />
          </Disclosure>
          <p className="mt-3 text-xs text-neutral-700 dark:text-neutral-300">
            GDP growth, CPI inflation and the unemployment rate are calendar-year figures from Table 2.3 of the {central.currentLabel} Economic and fiscal outlook. Borrowing is public sector net borrowing in £ billion for the financial year that starts in that calendar year, from the OBR aggregates table. Bank Rate is the quarterly path on the interest-rate chart, not an annual average.
          </p>
        </>
      ) : (
        <EmptySource name="The OBR economy forecast" pending detail="It appears here once the Economic and fiscal outlook charts and tables are loaded." />
      )}
      <RelatedPages
        links={[
          { href: "/forecasts", label: "OBR borrowing forecast" },
          { href: "/budgets", label: "How each Budget turned out" },
          { href: "/debt", label: "Bank Rate and gilt yields" },
        ]}
      />
    </>
  );
}

function ForecastChart({ id, title, points, source }: { id: string; title: string; points: { period: string; value: number }[]; source: ReturnType<typeof sourceNote> }) {
  return (
    <ChartFrame id={id} path="/forecasts/economy" title={title} subtitle="Per cent, calendar years." source={source}>
      <WhenVisible>
        <LongRunLine points={points} unit="pct" name="OBR forecast" forecastFrom={points[0]?.period ?? null} />
      </WhenVisible>
    </ChartFrame>
  );
}

function sourceNote(meta: (typeof SOURCES)["budgets-obr"], url: string, releaseDate: string | null, title: string) {
  return <SourceNote publisher={meta.publisher} title={title} url={url} releaseDate={releaseDate} licenceUrl={meta.licenceUrl} sourceId="budgets-obr" />;
}

function recentQuarters(central: CentralForecast) {
  const start = central.gdp[0] ? `${Number(central.gdp[0].period) - 1}Q1` : "2025Q1";
  return central.bankRate.filter((point) => point.period >= start);
}

function borrowingCell(central: CentralForecast, calendarYear: string): string {
  const fy = `${calendarYear}-${String(Number(calendarYear) + 1).slice(2)}`;
  const point = central.borrowing.find((item) => item.period === fy);
  return point ? formatBillions(point.value) : "—";
}

function coverage(central: CentralForecast): string {
  const start = central.gdp[0]?.period ?? central.borrowing[0]?.period.slice(0, 4) ?? "2026";
  const end = central.borrowing.at(-1)?.period.slice(0, 4) ?? central.gdp.at(-1)?.period ?? start;
  return `${start}-01/${end}-12`;
}
