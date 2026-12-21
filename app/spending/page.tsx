import { TopicStory } from "@/components/topic-story";
import { DepartmentsRealFigure, PerPersonFigure, PerPupilFigure } from "@/components/spending-figures";
import { StoryStepper } from "@/components/story-stepper";
import Link from "next/link";

import { SpendingFunctions } from "@/components/spending-functions";
import { CiteShare } from "@/components/cite-share";
import { DownloadLink } from "@/components/download-link";
import { PageFaq } from "@/components/page-faq";
import { DepartmentChart, HistoryChart, FunctionMixChart, SpendingPie } from "@/components/lazy-charts";
import { JumpTo } from "@/components/jump-to";
import { RelatedPages } from "@/components/related-pages";
import { WhenVisible } from "@/components/when-visible";
import { Breadcrumb, ChartFrame, EmptySource, JsonLd, PageIntro, Reviewed, SourceNote, breadcrumbJsonLd, datasetJsonLd, faqPageJsonLd } from "@/components/blocks";
import { fiscalMarkers } from "@/lib/budgets/markers";
import { formatBillions, formatGbpFromMillions, formatPercent } from "@/lib/format";
import { spendingBreakdownSentence } from "@/lib/headlines";
import { functionMix, realFunctionGrowth } from "@/lib/mix";
import { hundredPounds, spendingShares } from "@/lib/spending-shares";
import { SITE_URL } from "@/lib/site";
import { PersonalTaxNote } from "@/components/personal-tax-note";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { shareCard } from "@/lib/share-card";
import { priceBundle } from "@/lib/prices";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SOURCES } from "@/lib/site";

export async function generateMetadata() {
  const card = await shareCard("/spending");
  return pageMeta({
    title: PAGE_COPY.spending.title,
    description: card?.description ?? PAGE_COPY.spending.description,
    path: "/spending",
    og: card ? { kicker: card.kicker, title: card.sentence, alt: card.sentence, version: card.version } : undefined,
  });
}

export default async function SpendingPage() {
  const [loaded, priceLoaded, markers] = await Promise.all([readSnapshot("pesa"), readSnapshot("ons-prices"), fiscalMarkers()]);
  const snapshot = takeSnapshot("pesa", loaded.snapshot);
  const prices = takeSnapshot("ons-prices", priceLoaded.snapshot);
  const bundle = prices ? priceBundle(prices.data) : null;
  const meta = SOURCES.pesa;
  if (!snapshot) return <EmptySource name="PESA spending" />;
  const { functions, departments, departmentPlans, functionHistory } = snapshot.data;
  const growth = bundle ? realFunctionGrowth(functionHistory, bundle.deflatorQuarters) : [];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("UK government spending breakdown", "/spending")} />
      <JsonLd data={faqPageJsonLd("/spending", spendingFaq(functions, snapshot.sourceUrl))} />
      <JsonLd
        data={datasetJsonLd({
          path: "/spending",
          name: "UK public spending by function and department (PESA)",
          description: `Public sector expenditure on services in ${functions.year} and central government departmental expenditure limits, from HM Treasury PESA 2026.`,
          keywords: ["UK government spending breakdown", "UK public spending", "where UK tax goes", "PESA"],
          temporalCoverage: "2025-04/2026-03",
          variableMeasured: ["Expenditure on services by COFOG function", "DEL by department"],
          dateModified: snapshot.releaseDate,
          sources: [{ id: "pesa", name: meta.title, url: snapshot.sourceUrl, publisher: meta.publisher, licenceUrl: meta.licenceUrl, releaseDate: snapshot.releaseDate }],
        })}
      />
      <Breadcrumb current="Spending" />
      <JumpTo
        links={[
          { href: "#breakdown", label: "Breakdown" },
          { href: "#mix", label: "Mix over time" },
          { href: "#functions", label: "By function" },
          { href: "#growth", label: "Real growth" },
          { href: "#departments", label: "Departments" },
          { href: "#per-person-real", label: "Per person" },
          { href: "#questions", label: "Questions" },
          { href: "#where-it-goes", label: "Your own tax" },
        ]}
      />
      <PageIntro
        kicker="HM Treasury PESA"
        title="Where does UK government spending go?"
        lede={
          <>
            <p>
              {spendingBreakdownSentence(functions.year, hundredPounds(spendingShares(functions.items, functions.totalServices))) ??
                `HM Treasury's spending breakdown for ${functions.year} is not available.`}{" "}
              In {functions.year}, public sector spending on services was {functions.totalServices == null ? "not available" : formatBillions(functions.totalServices)}. Total managed expenditure, which also includes items not allocated to a function, was {functions.totalManagedExpenditure == null ? "not available" : formatBillions(functions.totalManagedExpenditure)}. Public sector debt interest is counted within general public services.
            </p>
            <p className="mt-2">
              These figures are shares of spending, not a split of anyone&apos;s tax. Tax is not earmarked. Outturn is money already spent. Plans are amounts set for later years and can change. Receipts are on{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/receipts">
                where UK tax comes from
              </Link>
              .
            </p>
            <Reviewed updated={snapshot.releaseDate} reviewed={snapshot.retrievedAt} />
          </>
        }
      />
      <SpendingSplit year={functions.year} items={functions.items} sourceUrl={snapshot.sourceUrl} releaseDate={snapshot.releaseDate} />
      <StoryStepper current="/spending" />
      <CiteShare
        sentence={spendingCite(functions, growth)}
        citation={`${spendingCite(functions, growth)} Source: ${meta.publisher}, PESA, published ${snapshot.releaseDate ?? ""}. Via budget.vahaah.com/spending.`}
        url={`${SITE_URL}/spending`}
      />
      <PersonalTaxNote spend={{ year: functions.year, total: functions.totalServices, items: functions.items }} />
      <div className="mt-6">
        <ChartFrame
          id="mix"
          path="/spending"
          title="Spending on services over time"
          subtitle="Shares of spending on services by function. Switch to 100% to compare the mix. Real terms removes the effect of rising prices, so years can be compared fairly."
          source={
            <SourceNote
              publisher={meta.publisher}
              title="Public Expenditure Statistical Analyses (PESA), table 4.2"
              url={snapshot.sourceUrl}
              releaseDate={snapshot.releaseDate}
              licenceUrl={meta.licenceUrl}
              sourceId="pesa"
            />
          }
        >
          <WhenVisible>
            <FunctionMixChart
              pounds={functionMix(functionHistory, false)}
              shares={functionMix(functionHistory, true)}
              prices={bundle}
            />
          </WhenVisible>
        </ChartFrame>
      </div>
      <div id="growth" className="mt-3 scroll-mt-28 border border-neutral-200 p-6 dark:border-neutral-800">
        <h2 className="text-sm font-medium">Which functions grew fastest in real terms?</h2>
        <p className="mt-1 text-sm text-neutral-800 dark:text-neutral-200">
          {growth[0]
            ? `Real terms removes the effect of rising prices, so years can be compared fairly. Growth since ${growth[0].from} is worked out after adjusting for inflation with the financial-year GDP deflator (L8GG).`
            : "Real terms removes the effect of rising prices, so years can be compared fairly."}
        </p>
        <p className="mt-2 text-sm text-neutral-800 dark:text-neutral-200">
          Debt interest sits inside general public services in HM Treasury&apos;s figures. Departmental budgets (DEL) are set in advance at spending reviews. Annually managed spending (AME), such as pensions and debt interest, depends on demand and is forecast each year.
        </p>
        <ol className="mt-4 space-y-2 text-sm">
          {growth.slice(0, 6).map((row, index) => (
            <li key={row.name} className="flex justify-between gap-3">
              <span className={index < 3 ? "font-medium" : ""}>{row.name}</span>
              <span className="tabular-nums">
                {row.change < 0 ? "fallen" : "grown"} {formatPercent(Math.abs(row.change))} since {row.from}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div id="functions" className="mt-3 scroll-mt-28">
      <ChartFrame
        id="by-function"
        path="/spending"
        title={`Spending on services by function, ${functions.year}`}
        subtitle="£bn."
        source={
          <SourceNote
            publisher={meta.publisher}
            title="Public Expenditure Statistical Analyses (PESA), table 4.2"
            url={snapshot.sourceUrl}
            releaseDate={snapshot.releaseDate}
            licenceUrl={meta.licenceUrl}
            extra="Top-level functions only. EU transactions are shown only when positive."
            sourceId="pesa"
          />
        }
      >
        <SpendingFunctions items={functions.items} year={functions.year} total={functions.totalServices ?? null} prices={bundle} />
      </ChartFrame>
      <div className="mt-3">
        <ChartFrame
          id="tme"
          path="/spending"
          title="Total managed expenditure over time"
          subtitle="£bn, by financial year. From PESA table 4.2."
          source={
            <SourceNote
              publisher={meta.publisher}
              title="Public Expenditure Statistical Analyses (PESA), total managed expenditure"
              url={snapshot.sourceUrl}
              releaseDate={snapshot.releaseDate}
              licenceUrl={meta.licenceUrl}
              sourceId="pesa"
            />
          }
        >
          <WhenVisible>
            <HistoryChart
              points={functionHistory.flatMap((row) =>
                row.totalManagedExpenditure == null ? [] : [{ period: row.year, value: row.totalManagedExpenditure }],
              )}
              frequency="financial"
              unit="billion"
              prices={bundle}
              name="Total managed expenditure"
              markers={markers}
            />
          </WhenVisible>
        </ChartFrame>
      </div>
      </div>
      <div className="mt-3">
        <ChartFrame
          id="departments"
          path="/spending"
          title="Departmental budgets (DEL) by department"
          subtitle="£bn. Central government spending within departmental expenditure limits."
          source={
            <SourceNote
              publisher={meta.publisher}
              title={`PESA table 6.1. Total spent in ${departments.year}: ${departments.total == null ? "not available" : formatGbpFromMillions(departments.total)}.`}
              url={snapshot.sourceUrl}
              releaseDate={snapshot.releaseDate}
              licenceUrl={meta.licenceUrl}
              sourceId="pesa"
            />
          }
        >
          <WhenVisible>
            <DepartmentChart
              prices={bundle}
              outturn={{ year: departments.year, items: departments.items }}
              plans={{ year: departmentPlans.year, items: departmentPlans.items }}
            />
          </WhenVisible>
        </ChartFrame>
      </div>
      <section id="per-person-real" className="mt-10 scroll-mt-28" aria-labelledby="per-person-title">
        <h2 id="per-person-title" className="text-xl font-semibold tracking-tight">Per person, per pupil and in real terms</h2>
        <p className="mt-1 max-w-[68ch] text-neutral-900 dark:text-neutral-100">Spending adjusted for prices and population, and departmental plans in real terms.</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <PerPersonFigure pesa={snapshot} population={prices?.data.ukpop?.years} path="/spending" />
          <DepartmentsRealFigure pesa={snapshot} path="/spending" />
          <PerPupilFigure pesa={snapshot} path="/spending" />
        </div>
      </section>
      <section id="questions" className="mt-8 scroll-mt-28">
        <h2 className="mb-2 text-sm font-medium">Questions</h2>
        <PageFaq items={spendingFaq(functions, snapshot.sourceUrl)} />
      </section>
      <RelatedPages
        links={[
          { href: "/receipts", label: "UK tax receipts" },
          { href: "/borrowing", label: "UK government borrowing" },
        ]}
      />
      <TopicStory path="/spending" figures={[]} title="" />
    </>
  );
}

function SpendingSplit({
  year,
  items,
  sourceUrl,
  releaseDate,
}: {
  year: string;
  items: { name: string; value: number }[];
  sourceUrl: string;
  releaseDate: string | null;
}) {
  const shares = spendingShares(items, null);
  const pounds = hundredPounds(shares);
  if (pounds.length === 0) return null;
  return (
    <div id="breakdown" className="mb-6 grid scroll-mt-28 gap-4 lg:grid-cols-2">
      <ChartFrame
        id="spending-pie"
        path="/spending"
        title={`Where each £100 of spending on services went in ${year}`}
        subtitle="Whole pounds. They add to £100."
        source={
          <SourceNote
            publisher="HM Treasury"
            title="PESA table 4.2, shares of spending on services"
            url={sourceUrl}
            releaseDate={releaseDate}
            licenceUrl="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
            sourceId="pesa"
            extra="Not a share of total managed expenditure."
          />
        }
      >
        <WhenVisible>
          <SpendingPie slices={pounds} />
        </WhenVisible>
        <p className="mt-2 text-sm">
          <DownloadLink href="/spending/csv" event="CSV download">
            Download the breakdown (CSV)
          </DownloadLink>
        </p>
      </ChartFrame>
      <div className="border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="text-sm font-medium">Each £100 of spending on services</h2>
        <ul className="mt-3 divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
          {pounds.map((row) => (
            <li key={row.name} className="flex min-h-11 items-center justify-between gap-3">
              <span>{row.name}</span>
              <span className="tabular-nums">£{row.pounds}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function spendingCite(
  functions: { year: string; totalServices: number | null; items: { name: string; value: number }[] },
  growth: { name: string; from: string; change: number }[],
): string {
  const top = [...functions.items].filter((item) => item.value > 0).sort((left, right) => right.value - left.value)[0];
  if (!top || functions.totalServices == null) return `Spending on services in ${functions.year}.`;
  const name = top.name.replace(/^\d+\.\s*/, "");
  const share = formatPercent((top.value / functions.totalServices) * 100);
  const grown = growth.find((row) => row.name === name);
  const change = grown
    ? grown.change < 0
      ? ` It has fallen ${formatPercent(Math.abs(grown.change))} in real terms since ${grown.from}.`
      : ` It has grown ${formatPercent(grown.change)} in real terms since ${grown.from}.`
    : "";
  return `${name} was the largest area of spending on services in ${functions.year}, at ${formatBillions(top.value)} (${share}).${change}`;
}

function spendingFaq(
  functions: { year: string; totalServices: number | null; totalManagedExpenditure: number | null; items: { name: string; value: number }[] },
  sourceUrl: string,
) {
  const pounds = hundredPounds(spendingShares(functions.items, functions.totalServices));
  const breakdown = spendingBreakdownSentence(functions.year, pounds);
  const totals =
    functions.totalServices == null
      ? `Spending on services in ${functions.year} is not available.`
      : `Public sector spending on services was ${formatBillions(functions.totalServices)} in ${functions.year}${functions.totalManagedExpenditure == null ? "" : `, and total managed expenditure was ${formatBillions(functions.totalManagedExpenditure)}`}.`;
  const top = pounds
    .slice(0, 5)
    .map((row) => `${row.name} £${row.pounds}`)
    .join(", ");
  return [
    {
      question: "What does the UK government spend money on?",
      answer: `${totals} ${breakdown ?? ""}`.trim(),
      links: [{ href: sourceUrl, label: "HM Treasury PESA" }],
    },
    {
      question: "Where does UK tax go?",
      answer: `UK taxes are not earmarked for a service. The official picture of where public money went is HM Treasury's spending on services. ${breakdown ?? totals} Income tax and National Insurance are only part of public sector receipts.`,
      links: [
        { href: "/receipts", label: "Where UK tax comes from" },
        { href: "/faq#where-do-my-taxes-go", label: "Where do my taxes go?" },
      ],
    },
    {
      question: "What is the UK government spending breakdown?",
      answer: top
        ? `In ${functions.year}, each £100 of spending on services split as ${top}, with the rest across the other functions. The pounds add to £100.`
        : `The ${functions.year} spending breakdown is not available.`,
    },
    {
      question: "Is UK tax earmarked for the NHS or other services?",
      answer:
        "No. Tax is not earmarked. Budget does not split a salary across services. The spending shares on this page show where public spending on services went, from HM Treasury.",
    },
  ];
}
