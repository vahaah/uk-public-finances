import { TopicStory } from "@/components/topic-story";
import { StoryStepper } from "@/components/story-stepper";
import Link from "next/link";

import { Disclosure } from "@/components/disclosure";
import { ForecastTrackChart, SmallSeriesChart } from "@/components/lazy-charts";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, DataTable, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, breadcrumbJsonLd, datasetJsonLd } from "@/components/blocks";
import { budgetForecastSentence } from "@/lib/headlines";
import { formatBillions, formatMonth, formatMonthYear, formatPercent, roundBn } from "@/lib/format";
import { cumulativeYear, forecastFor, outturnFor, recentWindow, shareOf, vintageLabel } from "@/lib/forecasts-view";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { laterStamp } from "@/lib/sitemap-entries";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SOURCES } from "@/lib/site";

export const metadata = pageMeta({
  title: PAGE_COPY.forecasts.title,
  description: PAGE_COPY.forecasts.description,
  path: "/forecasts",
});

function previousFy(fy: string): string {
  const start = Number(fy.slice(0, 4)) - 1;
  return `${start}-${String(start + 1).slice(2)}`;
}

export default async function ForecastsPage() {
  const [onsLoaded, obrLoaded, efoLoaded] = await Promise.all([readSnapshot("ons-psf"), readSnapshot("obr-databank"), readSnapshot("budgets-obr")]);
  const ons = takeSnapshot("ons-psf", onsLoaded.snapshot);
  const obr = takeSnapshot("obr-databank", obrLoaded.snapshot);
  const efo = takeSnapshot("budgets-obr", efoLoaded.snapshot);
  const central = efo?.data.efo?.data?.central ?? null;
  const budgetForecast = central ? budgetForecastSentence(central) : null;
  const inflation = central?.cpi[0] ?? null;
  const bankRate = central ? central.bankRate.find((point) => point.period === `${central.gdp[0]?.period ?? ""}Q4` && point.current != null) : null;
  const meta = SOURCES["obr-databank"];
  const onsMeta = SOURCES["ons-psf"];
  const fyData = ons?.data.financialYear ?? null;
  const fy = fyData?.year ?? null;
  const months = ons?.data.series.j5ii?.months ?? [];
  const series = obr?.data.series ?? [];
  const psnb = series.find((item) => /net borrowing/i.test(item.name));
  const vintage = vintageLabel(obr?.data.round ?? null);
  const forecast = fy ? forecastFor(psnb, fy) : null;
  const thisYear = fy ? cumulativeYear(months, fy) : [];
  const lastFy = fy ? previousFy(fy) : null;
  const lastYear = lastFy ? cumulativeYear(months, lastFy) : [];
  const monthsIn = fyData?.months.length ?? 0;
  const ytd = fyData ? roundBn(-fyData.borrowing / 1000) : null;
  const lastYtd = monthsIn > 0 ? (lastYear[monthsIn - 1] ?? null) : null;
  const lastFull = lastYear[11] ?? (lastFy ? outturnFor(psnb, lastFy) : null);
  const share = shareOf(ytd, forecast);
  const lastShare = shareOf(lastYtd, lastFull);
  const asOf = vintage ? `OBR data as of ${vintage.replace(/ Economic and fiscal outlook$/i, "")}.` : obr ? `OBR data as of ${formatMonthYear(obr.releaseDate)}.` : null;
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("OBR forecasts against outturn", "/forecasts")} />
      <JsonLd
        data={datasetJsonLd({
          path: "/forecasts",
          name: "ONS borrowing outturn and OBR forecast",
          description: "Public sector net borrowing recorded so far this financial year, from the ONS, against the OBR forecast for the full year.",
          keywords: ["OBR forecast", "UK deficit", "public sector net borrowing"],
          temporalCoverage: fyData ? `${fyData.year.slice(0, 4)}-04/${fyData.through}` : "2026-04/2026-09",
          variableMeasured: ["Public sector net borrowing outturn", "OBR borrowing forecast"],
          dateModified: laterStamp(obr?.releaseDate, ons?.releaseDate),
          sources: [
            { id: "ons-psf", name: onsMeta.title, url: ons?.sourceUrl ?? onsMeta.page, publisher: onsMeta.publisher, licenceUrl: onsMeta.licenceUrl, releaseDate: ons?.releaseDate ?? null },
            { id: "obr-databank", name: meta.title, url: obr?.sourceUrl ?? meta.page, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: obr?.releaseDate ?? null },
          ],
        })}
      />
      <Breadcrumb current="Forecasts" />
      <PageIntro
        kicker="Office for Budget Responsibility"
        title="What does the OBR forecast for UK borrowing?"
        lede={
          <>
            <p>
              {fy && ytd != null
                ? `UK government borrowing in ${fy} so far is ${formatBillions(ytd)}${forecast != null ? `, against an OBR forecast of ${formatBillions(forecast)} for the full year` : ""}.`
                : "The ONS records how much the UK government has borrowed so far this financial year. The OBR forecasts borrowing for the whole year."}
            </p>
            <p className="mt-2">
              Borrowing is not spread evenly across the months, so the fairest comparison is with the same point last year. For{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/budgets">
                how past forecasts turned out
              </Link>
              , see each Budget. Monthly figures are on{" "}
              <a className="underline decoration-neutral-500 underline-offset-4" href="/borrowing">
                UK government borrowing
              </a>
              . GDP, inflation and Bank Rate are on the{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts/economy">
                OBR economy forecast
              </Link>
              .
            </p>
            <Reviewed updated={laterStamp(efo?.releaseDate, obr?.releaseDate, ons?.releaseDate)} reviewed={laterStamp(efo?.retrievedAt, obr?.retrievedAt)} />
          </>
        }
      />
      {budgetForecast || inflation || bankRate ? (
        <section className="mb-8 max-w-[68ch] space-y-6 text-sm leading-6">
          {budgetForecast ? (
            <div>
              <h2 className="text-xl font-semibold tracking-tight">OBR budget forecast</h2>
              <p className="mt-2">{budgetForecast} The figure is public sector net borrowing for the financial year, from the OBR aggregates table.</p>
            </div>
          ) : null}
          {bankRate?.current != null && central ? (
            <div>
              <h2 className="text-xl font-semibold tracking-tight">OBR interest rate forecast</h2>
              <p className="mt-2">
                The OBR&apos;s {central.currentLabel} forecast puts Bank Rate at {formatPercent(bankRate.current)} in the fourth quarter of {bankRate.period.slice(0, 4)}
                {bankRate.previous != null && central.previousLabel ? `, against ${formatPercent(bankRate.previous)} in its ${central.previousLabel} forecast` : ""}. The quarterly path is on the{" "}
                <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts/economy#economy-bank-rate">
                  economy forecast
                </Link>
                . The Bank of England&apos;s latest Bank Rate, which is an outturn rather than a forecast, is on{" "}
                <Link className="underline decoration-neutral-500 underline-offset-4" href="/debt#yields">
                  debt and gilts
                </Link>
                .
              </p>
            </div>
          ) : null}
          {inflation && central ? (
            <div>
              <h2 className="text-xl font-semibold tracking-tight">OBR inflation forecast</h2>
              <p className="mt-2">
                The OBR&apos;s {central.currentLabel} forecast is for CPI inflation of {formatPercent(inflation.value)} in {inflation.period}. The path for later years is on the{" "}
                <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts/economy#economy-cpi">
                  economy forecast
                </Link>
                .
              </p>
            </div>
          ) : null}
        </section>
      ) : null}
      <StoryStepper current="/forecasts" />
      {fyData && fy ? (
        <ChartFrame
          id="borrowing-against-forecast"
          path="/forecasts"
          title={`Borrowing so far in ${fy}, against the OBR forecast for the year`}
          subtitle="£bn, running total since April."
          source={
            <SourceNote
              publisher={onsMeta.publisher}
              title="Public sector net borrowing excluding public sector banks (J5II), running total from April"
              url={ons?.sourceUrl ?? onsMeta.page}
              releaseDate={ons?.releaseDate ?? null}
              licenceUrl={onsMeta.licenceUrl}
              sourceId="ons-psf"
              extra={asOf ? `Forecast: ${meta.publisher}. ${asOf}` : undefined}
            />
          }
        >
          <dl className="mb-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-neutral-700 dark:text-neutral-300">Borrowed so far</dt>
              <dd className="text-lg font-medium tabular-nums">{ytd != null ? formatBillions(ytd) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-700 dark:text-neutral-300">OBR forecast for the year</dt>
              <dd className="text-lg font-medium tabular-nums">{forecast != null ? formatBillions(forecast) : "Not loaded"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-700 dark:text-neutral-300">Share of the forecast after {monthsIn} months</dt>
              <dd className="text-lg font-medium tabular-nums">{share != null ? formatPercent(share, 0) : "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-700 dark:text-neutral-300">Share at the same point last year</dt>
              <dd className="text-lg font-medium tabular-nums">{lastShare != null ? formatPercent(lastShare, 0) : "—"}</dd>
            </div>
          </dl>
          <WhenVisible>
            <ForecastTrackChart thisYear={thisYear} lastYear={lastYear} forecast={forecast} thisLabel={fy} lastLabel={lastFy ?? "Last year"} />
          </WhenVisible>
          <p className="mt-2 text-xs text-neutral-700 dark:text-neutral-300">
            The solid line is {fy} so far and the dashed line is {lastFy}. The dotted line is the OBR forecast for the whole of {fy}. The OBR does not publish a month-by-month forecast. Not adjusted for inflation.
          </p>
          <Disclosure summary="Show table">
            <DataTable
              columns={["Month", `${fy}, £bn`, `${lastFy}, £bn`]}
              rows={fyData.months.map((row, index) => [formatMonth(row.period), formatBillions(roundBn(-row.cumulative / 1000)), lastYear[index] != null ? formatBillions(lastYear[index] ?? 0) : "—"])}
            />
          </Disclosure>
        </ChartFrame>
      ) : (
        <EmptySource name="ONS borrowing" />
      )}
      {obr && series.length > 0 ? (
        <div className="mt-3">
          <ChartFrame
            id="outturn-and-forecast"
            path="/forecasts"
            title={`Outturn and forecast, from the ${vintage ?? "OBR public finances databank"}`}
            subtitle="£bn, by financial year. The last 10 years of outturn, then 5 years of forecast (dashed)."
            source={<SourceNote publisher={meta.publisher} title="Public finances databank" url={obr.sourceUrl} releaseDate={obr.releaseDate} licenceUrl={meta.licenceUrl} sourceId="obr-databank" />}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {series.slice(0, 4).map((item) => (
                <WhenVisible key={item.name}>
                  <SmallSeriesChart name={item.name} points={recentWindow(item.points)} />
                </WhenVisible>
              ))}
            </div>
            {series.slice(0, 4).map((item) => (
              <Disclosure key={item.name} summary={`Show table: ${item.name}`}>
                <DataTable
                  columns={["Financial year", "Outturn", "Forecast"]}
                  rows={recentWindow(item.points).map((point) => [
                    point.year,
                    point.outturn == null ? "—" : formatBillions(roundBn(point.outturn)),
                    point.forecast == null ? "—" : formatBillions(roundBn(point.forecast)),
                  ])}
                />
              </Disclosure>
            ))}
            <p className="mt-3 text-sm">
              <Link className="underline decoration-neutral-400 underline-offset-4" href="/forecasts/history">
                Full history from 1946, with a CSV download
              </Link>
            </p>
          </ChartFrame>
        </div>
      ) : (
        <div className="mt-3">
          <EmptySource name="The OBR forecast" pending detail="Until it is, this page shows ONS figures only." />
        </div>
      )}
      <p className="mt-3 text-sm">
        <Link className="underline decoration-neutral-400 underline-offset-4" href="/budgets">
          Earlier Budgets and how their forecasts turned out
        </Link>
      </p>
      <RelatedPages
        links={[
          { href: "/borrowing", label: "UK government borrowing" },
          { href: "/budgets", label: "How each UK Budget turned out" },
          { href: "/forecasts/economy", label: "OBR GDP, inflation and Bank Rate" },
          { href: "/forecasts/history", label: "OBR databank since 1946" },
        ]}
      />
      <TopicStory path="/forecasts" figures={["gdp", "independent", "cpi", "rhdiRolling"]} title="The economy in the latest forecast" />
    </>
  );
}
