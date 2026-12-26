import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { FiscalAnswerBoard } from "@/components/fiscal-answers";
import { JumpTo } from "@/components/jump-to";
import { TopicStory } from "@/components/topic-story";
import { StoryStepper } from "@/components/story-stepper";
import { BorrowingChart, CumulativeChart } from "@/components/lazy-charts";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, DataTable, breadcrumbJsonLd, datasetJsonLd, EmptySource, JsonLd, PageIntro, SourceNote } from "@/components/blocks";
import { fiscalMarkers } from "@/lib/budgets/markers";
import { deficitLeadSentence, fiscalAnswersFromOns } from "@/lib/fiscal-answers";
import { formatDateLong, formatGbpFromMillions, formatMonth, formatMonthLong, previousFinancialYear } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { shareCard } from "@/lib/share-card";
import { SITE_URL } from "@/lib/site";
import { priceBundle } from "@/lib/prices";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SOURCES } from "@/lib/site";

export async function generateMetadata() {
  const card = await shareCard("/borrowing");
  return pageMeta({
    title: card?.title ?? PAGE_COPY.borrowing.title,
    description: card?.description ?? PAGE_COPY.borrowing.description,
    path: "/borrowing",
    og: card ? { kicker: card.kicker, title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

export default async function BorrowingPage() {
  const [loaded, priceLoaded, markers] = await Promise.all([readSnapshot("ons-psf"), readSnapshot("ons-prices"), fiscalMarkers()]);
  const snapshot = takeSnapshot("ons-psf", loaded.snapshot);
  const prices = takeSnapshot("ons-prices", priceLoaded.snapshot);
  const bundle = prices ? priceBundle(prices.data) : null;
  const meta = SOURCES["ons-psf"];
  if (!snapshot) return <EmptySource name="ONS borrowing" />;
  const fy = snapshot.data.financialYear;
  const sign = snapshot.data.bulletinSign;
  const answers = fiscalAnswersFromOns(snapshot.data);
  const deficit = deficitLeadSentence(answers);
  const answer =
    fy && sign.financialYearBorrowing != null
      ? `Public sector net borrowing in the financial year ${fy.year} to date (April to ${formatMonthLong(fy.through)}) was ${formatGbpFromMillions(sign.financialYearBorrowing)}. In the same months of the previous financial year it was ${sign.previousFinancialYearBorrowing == null ? "not available" : formatGbpFromMillions(sign.previousFinancialYearBorrowing)}.${deficit ? ` ${deficit}` : ""}`
      : "Monthly public sector net borrowing, excluding public sector banks.";
  const source = (
    <SourceNote
      publisher={meta.publisher}
      title="Public sector net borrowing excluding public sector banks (J5II)"
      url={snapshot.sourceUrl}
      releaseDate={snapshot.releaseDate}
      licenceUrl={meta.licenceUrl}
      sourceId="ons-psf"
    />
  );
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("UK government borrowing and the deficit", "/borrowing")} />
      <JsonLd
        data={datasetJsonLd({
          path: "/borrowing",
          name: "UK public sector net borrowing, monthly and financial year to date",
          description:
            "Monthly public sector net borrowing excluding public sector banks, and the financial year running total compared with a year earlier, from the ONS.",
          keywords: ["UK government borrowing", "budget deficit", "PSNB"],
          temporalCoverage: "1993-01/2026-09",
          variableMeasured: ["Public sector net borrowing excluding public sector banks (J5II)", "Current budget deficit (JW2T)"],
          dateModified: snapshot.releaseDate,
          sources: [{ id: "ons-psf", name: meta.title, url: snapshot.sourceUrl, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: snapshot.releaseDate }],
        })}
      />
      <Breadcrumb current="Borrowing" />
      <JumpTo
        links={[
          { href: "#answer", label: "So far this year" },
          { href: "#answers", label: "Debt and deficit" },
          { href: "#by-year", label: "By year" },
          { href: "#by-month", label: "By month" },
          { href: "#so-far", label: "Running total" },
          { href: "#forecast", label: "Latest forecast" },
        ]}
      />
      <PageIntro
        kicker="Public sector finances"
        title="How much is the UK government borrowing?"
        lede={
          <>
            <p id="answer">{answer}</p>
          </>
        }
      />
      <FiscalAnswerBoard answers={answers} emphasis="borrowing" />
      <p className="mb-6 max-w-[68ch] text-sm leading-6 text-neutral-800 dark:text-neutral-200">
        Borrowing is the gap between what the public sector spends and what it receives. Figures are revised in later releases. The running total adds to{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/debt">
          net debt
        </Link>
        . Comparison with a forecast is on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts">
          forecasts
        </Link>
        , and how past forecasts turned out is on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/budgets">
          Budgets
        </Link>
        . Debt interest is on{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/debt/interest">
          debt interest
        </Link>
        .
      </p>
      <CiteShare
        sentence={answer}
        citation={`${answer} Source: ${meta.publisher}, J5II, published ${formatDateLong(snapshot.releaseDate)}. Via budget.vahaah.com/borrowing.`}
        url={`${SITE_URL}/borrowing`}
      />
      <StoryStepper current="/borrowing" />
      <ChartFrame id="by-month" path="/borrowing" title="Public sector net borrowing by month" subtitle="£bn. Bars above zero are borrowing; below zero, a surplus." source={source}>
        <WhenVisible>
          <BorrowingChart
            months={snapshot.data.series.j5ii?.months ?? []}
            quarters={snapshot.data.series.j5ii?.quarters ?? []}
            years={snapshot.data.series.j5ii?.years ?? []}
            prices={bundle}
            markers={markers}
          />
        </WhenVisible>
      </ChartFrame>
      <div className="mt-3">
        <ChartFrame
          id="so-far"
          path="/borrowing"
          title={fy ? `Borrowing so far in ${fy.year} against ${previousFinancialYear(fy.year)}` : "Borrowing so far"}
          subtitle={`£bn, running total. In real terms, only ${fy?.year ?? "this year"} is adjusted. A share of GDP is not shown for part of a year.`}
          source={source}
        >
          {fy ? (
            <WhenVisible>
              <CumulativeChart months={fy.months} prices={bundle} thisYear={fy.year} lastYear={previousFinancialYear(fy.year)} />
            </WhenVisible>
          ) : null}
          {fy ? (
            <DataTable
              columns={["Month", `${fy.year}, £bn`, `${previousFinancialYear(fy.year)}, £bn`]}
              rows={fy.months.map((row) => [
                formatMonth(row.period),
                formatGbpFromMillions(-row.cumulative),
                row.previousCumulative == null ? "—" : formatGbpFromMillions(-row.previousCumulative),
              ])}
            />
          ) : null}
        </ChartFrame>
      </div>
      <RelatedPages
        links={[
          { href: "/debt", label: "UK national debt" },
          { href: "/debt/interest", label: "UK debt interest" },
          { href: "/forecasts", label: "OBR forecast" },
          { href: "/budgets", label: "Budgets" },
        ]}
      />
      <div id="forecast" className="scroll-mt-28">
        <TopicStory path="/borrowing" figures={["psnb", "borrowingChanges", "policy"]} title="Borrowing in the latest forecast" />
      </div>
    </>
  );
}
