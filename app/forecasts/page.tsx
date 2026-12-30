import { TopicStory } from "@/components/topic-story";
import { StoryStepper } from "@/components/story-stepper";
import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { Disclosure } from "@/components/disclosure";
import { PageFaq } from "@/components/page-faq";
import { ForecastTrackChart, SmallSeriesChart } from "@/components/lazy-charts";
import { JumpTo } from "@/components/jump-to";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, DataTable, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, Stat, breadcrumbJsonLd, datasetJsonLd, faqPageJsonLd } from "@/components/blocks";
import { budgetForecastSentence, forecastHeadlinesSentence } from "@/lib/headlines";
import { formatBillions, formatMonth, formatMonthYear, formatPercent, roundBn } from "@/lib/format";
import { cumulativeYear, forecastFor, outturnFor, recentWindow, shareOf, vintageLabel } from "@/lib/forecasts-view";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { headlinesFromSnapshots, shareCard } from "@/lib/share-card";
import { laterStamp } from "@/lib/sitemap-entries";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SITE_URL, SOURCES } from "@/lib/site";

export async function generateMetadata() {
  const card = await shareCard("/forecasts");
  return pageMeta({
    title: PAGE_COPY.forecasts.title,
    description: card?.description ?? PAGE_COPY.forecasts.description,
    path: "/forecasts",
    og: card ? { kicker: card.kicker, title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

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
  const headlines = headlinesFromSnapshots({
    central,
    efo: efo?.data.efo?.data ?? null,
    databank: obr?.data ?? null,
  });
  const headlineSentence = headlines ? forecastHeadlinesSentence(headlines) : null;
  const faqs = forecastFaq(
    headlineSentence,
    headlines,
    fy,
    ytd,
    forecast ?? (headlines?.borrowing?.period === fy ? headlines.borrowing.value : null),
  );
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("OBR budget forecast", "/forecasts")} />
      {faqs.length > 0 ? <JsonLd data={faqPageJsonLd("/forecasts", faqs)} /> : null}
      <JsonLd
        data={datasetJsonLd({
          path: "/forecasts",
          name: "OBR budget forecast and ONS borrowing outturn",
          description: headlineSentence ?? "Public sector net borrowing recorded so far this financial year, from the ONS, against the OBR forecast for the full year.",
          keywords: ["OBR budget forecast", "OBR forecast", "OBR inflation forecast", "OBR interest rate forecast", "UK debt forecast"],
          temporalCoverage: fyData ? `${fyData.year.slice(0, 4)}-04/${fyData.through}` : "2026-04/2026-09",
          variableMeasured: ["Real GDP growth", "CPI inflation", "Bank Rate", "Public sector net borrowing", "Public sector net debt"],
          dateModified: laterStamp(efo?.releaseDate, obr?.releaseDate, ons?.releaseDate),
          sources: [
            { id: "ons-psf", name: onsMeta.title, url: ons?.sourceUrl ?? onsMeta.page, publisher: onsMeta.publisher, licenceUrl: onsMeta.licenceUrl, releaseDate: ons?.releaseDate ?? null },
            { id: "obr-databank", name: meta.title, url: obr?.sourceUrl ?? meta.page, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: obr?.releaseDate ?? null },
            { id: "budgets-obr", name: SOURCES["budgets-obr"].title, url: efo?.sourceUrl ?? SOURCES["budgets-obr"].page, publisher: SOURCES["budgets-obr"].publisher, licenceUrl: SOURCES["budgets-obr"].licenceUrl, releaseDate: efo?.releaseDate ?? null },
          ],
        })}
      />
      <Breadcrumb current="Forecasts" />
      <JumpTo
        links={[
          ...(headlines ? [{ href: "#headlines", label: "Headlines" }] : []),
          { href: "#borrowing-against-forecast", label: "Borrowing" },
          { href: "#history", label: "History" },
          ...(faqs.length > 0 ? [{ href: "#questions", label: "Questions" }] : []),
        ]}
      />
      <PageIntro
        kicker="Office for Budget Responsibility"
        title="What is the latest OBR budget forecast?"
        lede={
          <>
            <p>
              {headlineSentence ??
                (fy && ytd != null
                  ? `UK government borrowing in ${fy} so far is ${formatBillions(ytd)}${forecast != null ? `, against an OBR forecast of ${formatBillions(forecast)} for the full year` : ""}.`
                  : "The OBR publishes an Economic and fiscal outlook with each Budget. It covers GDP, inflation, Bank Rate, borrowing and debt.")}
            </p>
            {headlines?.bankRate ? (
              <p className="mt-2">
                The OBR interest rate forecast puts Bank Rate at {formatPercent(headlines.bankRate.value)} in the fourth quarter of {headlines.bankRate.period.slice(0, 4)}. That is the OBR assumption, not the Bank of England outturn.
              </p>
            ) : null}
            {budgetForecast ? <p className="mt-2">{budgetForecast}</p> : null}
            <p className="mt-2">
              {fy && ytd != null
                ? `UK government borrowing in ${fy} so far is ${formatBillions(ytd)}${forecast != null ? `, against an OBR forecast of ${formatBillions(forecast)} for the full year` : ""}. `
                : ""}
              Borrowing is not spread evenly across the months, so the fairest comparison is with the same point last year. The quarterly economy path is on the{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts/economy">
                OBR economy forecast
              </Link>
              . The databank from 1946 is on{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts/history">
                forecast history
              </Link>
              . Monthly borrowing is on{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/borrowing">
                UK government borrowing
              </Link>
              .
            </p>
            <Reviewed updated={laterStamp(efo?.releaseDate, obr?.releaseDate, ons?.releaseDate)} reviewed={laterStamp(efo?.retrievedAt, obr?.retrievedAt)} />
          </>
        }
      />
      {headlines ? (
        <section id="headlines" className="mb-8 mt-6 scroll-mt-28" aria-labelledby="headlines-title">
          <h2 id="headlines-title" className="text-xl font-semibold tracking-tight">
            Latest OBR headline forecasts
          </h2>
          <p className="mt-1 max-w-[68ch] text-sm text-neutral-800 dark:text-neutral-200">
            Figures from the {headlines.label} Economic and fiscal outlook. GDP growth and CPI inflation are calendar years. Borrowing and debt are financial years.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {headlines.gdp ? (
              <Stat href="/forecasts/economy" label={`GDP growth, ${headlines.gdp.period}`} value={formatPercent(headlines.gdp.value)} detail="Real GDP growth, calendar year. OBR Table 2.3." />
            ) : null}
            {headlines.cpi ? (
              <Stat href="/forecasts/economy#economy-cpi" label={`CPI inflation, ${headlines.cpi.period}`} value={formatPercent(headlines.cpi.value)} detail="CPI inflation, calendar year. OBR Table 2.3." />
            ) : null}
            {headlines.bankRate ? (
              <Stat
                href="/forecasts/economy#economy-bank-rate"
                label={`Bank Rate, Q${headlines.bankRate.period.slice(-1)} ${headlines.bankRate.period.slice(0, 4)}`}
                value={formatPercent(headlines.bankRate.value)}
                detail="OBR interest rate forecast for the fourth quarter. Not the Bank of England outturn."
              />
            ) : null}
            {headlines.borrowing ? (
              <Stat
                href="#borrowing-against-forecast"
                label={`Borrowing, ${headlines.borrowing.period}`}
                value={formatBillions(headlines.borrowing.value)}
                detail="Public sector net borrowing for the financial year."
              />
            ) : null}
            {headlines.debt ? (
              <Stat
                href="/forecasts/history"
                label={`Net debt, ${headlines.debt.period}`}
                value={formatBillions(headlines.debt.value)}
                detail="Public sector net debt from the OBR public finances databank."
              />
            ) : null}
          </div>
          <p className="mt-4 text-sm">
            <Link className="underline decoration-neutral-400 underline-offset-4" href="/forecasts/economy">
              GDP, inflation and Bank Rate path
            </Link>
            {" · "}
            <Link className="underline decoration-neutral-400 underline-offset-4" href="/forecasts/history">
              Borrowing and debt history
            </Link>
            {" · "}
            <Link className="underline decoration-neutral-400 underline-offset-4" href="/borrowing">
              UK government borrowing
            </Link>
          </p>
        </section>
      ) : null}
      {headlineSentence ? (
        <CiteShare
          sentence={headlineSentence}
          citation={`${headlineSentence} Source: Office for Budget Responsibility, ${headlines?.label ?? "latest"} Economic and fiscal outlook. Via budget.vahaah.com/forecasts.`}
          url={`${SITE_URL}/forecasts`}
        />
      ) : null}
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
              caption={`Public sector net borrowing excluding public sector banks (J5II), ${fy} against ${lastFy ?? "the previous year"}, Office for National Statistics`}
              columns={["Month", `${fy}, £bn`, `${lastFy}, £bn`]}
              rows={fyData.months.map((row, index) => [formatMonth(row.period), formatBillions(roundBn(-row.cumulative / 1000)), lastYear[index] != null ? formatBillions(lastYear[index] ?? 0) : "—"])}
            />
          </Disclosure>
        </ChartFrame>
      ) : (
        <EmptySource name="ONS borrowing" />
      )}
      {obr && series.length > 0 ? (
        <div id="history" className="mt-3 scroll-mt-28">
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
                  caption={`${item.name}, ${recentWindow(item.points)[0]?.year ?? ""} to ${recentWindow(item.points).at(-1)?.year ?? ""}, Office for Budget Responsibility`}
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
        <div id="history" className="mt-3 scroll-mt-28">
          <EmptySource name="The OBR forecast" pending detail="Until it is, this page shows ONS figures only." />
        </div>
      )}
      <p className="mt-3 text-sm">
        <Link className="underline decoration-neutral-400 underline-offset-4" href="/budgets">
          Earlier Budgets and how their forecasts turned out
        </Link>
      </p>
      {faqs.length > 0 ? (
        <section id="questions" className="mt-8 scroll-mt-28">
          <h2 className="mb-2 text-sm font-medium">Questions</h2>
          <PageFaq items={faqs} />
        </section>
      ) : null}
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

function forecastFaq(
  headlineSentence: string | null,
  headlines: { label: string; gdp: { period: string; value: number } | null; cpi: { period: string; value: number } | null; bankRate: { period: string; value: number } | null; borrowing: { period: string; value: number } | null; debt: { period: string; value: number } | null } | null,
  fy: string | null,
  ytd: number | null,
  forecast: number | null,
) {
  const items = [];
  if (headlineSentence) {
    items.push({
      question: "What is the latest OBR budget forecast?",
      answer: headlineSentence,
      links: [
        { href: "/forecasts/economy", label: "OBR economy forecast" },
        { href: "/forecasts/history", label: "OBR databank history" },
      ],
    });
  }
  if (headlines?.bankRate) {
    items.push({
      question: "What does the OBR forecast for interest rates?",
      answer: `The OBR's ${headlines.label} forecast puts Bank Rate at ${formatPercent(headlines.bankRate.value)} in the fourth quarter of ${headlines.bankRate.period.slice(0, 4)}. That is the OBR's assumption for Bank Rate, not the Bank of England's latest decision.`,
      links: [{ href: "/forecasts/economy#economy-bank-rate", label: "Bank Rate path" }],
    });
  }
  if (headlines?.cpi) {
    items.push({
      question: "What does the OBR forecast for inflation?",
      answer: `The OBR's ${headlines.label} forecast is for CPI inflation of ${formatPercent(headlines.cpi.value)} in ${headlines.cpi.period}.`,
      links: [{ href: "/forecasts/economy#economy-cpi", label: "Inflation path" }],
    });
  }
  if (fy && ytd != null) {
    items.push({
      question: "What does the OBR forecast for UK borrowing?",
      answer:
        forecast != null
          ? `The OBR forecasts public sector net borrowing of ${formatBillions(forecast)} in ${fy}. Borrowing so far this year is ${formatBillions(ytd)}.`
          : `Borrowing so far in ${fy} is ${formatBillions(ytd)}. The OBR forecast for the full year is not loaded.`,
      links: [{ href: "/borrowing", label: "Monthly borrowing" }],
    });
  }
  if (headlines?.debt) {
    items.push({
      question: "What does the OBR forecast for UK debt?",
      answer: `The OBR public finances databank forecasts public sector net debt of ${formatBillions(headlines.debt.value)} in ${headlines.debt.period}.`,
      links: [{ href: "/forecasts/history", label: "Debt forecast history" }],
    });
  }
  return items;
}
