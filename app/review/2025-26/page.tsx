import Link from "next/link";

import { CiteShare } from "@/components/cite-share";
import { Breadcrumb, JsonLd, PageIntro, Reviewed, Stat, articleJsonLd, breadcrumbJsonLd } from "@/components/blocks";
import { formatBillions, formatGbpFromMillions, formatPercent } from "@/lib/format";
import { pageMeta } from "@/lib/meta";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { SITE_URL } from "@/lib/site";
import { spendingShares } from "@/lib/spending-shares";

const YEAR = "2025-26";
const FROM = "2025-04";
const TO = "2026-03";

export const metadata = pageMeta({
  title: "UK public finances, 2025-26",
  description: "UK public finances for 2025-26: HMRC receipts, PESA spending on services, and ONS borrowing for the financial year.",
  path: "/review/2025-26",
});

export default async function AnnualReviewPage() {
  const [hmrcLoaded, pesaLoaded, onsLoaded] = await Promise.all([readSnapshot("hmrc-receipts"), readSnapshot("pesa"), readSnapshot("ons-psf")]);
  const hmrc = takeSnapshot("hmrc-receipts", hmrcLoaded.snapshot);
  const pesa = takeSnapshot("pesa", pesaLoaded.snapshot);
  const ons = takeSnapshot("ons-psf", onsLoaded.snapshot);
  const receipts = hmrc?.data.annualHistory.find((year) => year.year === YEAR) ?? null;
  const spending = pesa?.data.functionHistory.find((year) => year.year === YEAR) ?? null;
  const borrowing = ons ? financialYearBorrowingMillions(ons.data.series.j5ii?.months ?? []) : null;
  const topSpend = spending ? spendingShares(spending.items, null)[0] : null;
  const sentence = receipts
    ? `In ${YEAR}, HMRC received ${formatGbpFromMillions(receipts.total)} in cash.${spending?.totalServices == null ? "" : ` Public spending on services was ${formatBillions(spending.totalServices)}.`} ${borrowing == null ? "" : `The ONS recorded ${formatGbpFromMillions(borrowing)} of public sector net borrowing over the same financial year.`}`
    : "The 2025-26 figures are not all loaded.";
  const reviewed = [hmrc?.releaseDate, pesa?.releaseDate, ons?.releaseDate].filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("2025-26 in charts", "/review/2025-26")} />
      <JsonLd
        data={articleJsonLd({
          path: "/review/2025-26",
          headline: "UK public finances, 2025-26",
          description: sentence,
          datePublished: reviewed ?? "2026-07-01",
          dateModified: reviewed ?? "2026-07-01",
        })}
      />
      <Breadcrumb current="2025-26" />
      <PageIntro
        kicker="2025-26"
        title="UK public finances, 2025-26"
        lede={
          <>
            <p>{sentence} HMRC cash and the ONS accrued totals are different measures. Spending on services is HM Treasury's PESA total, which is not total managed expenditure.</p>
            <Reviewed updated={reviewed} reviewed={hmrc?.retrievedAt ?? null} />
          </>
        }
      />
      <CiteShare sentence={sentence} citation={`${sentence} Via budget.vahaah.com/review/2025-26.`} url={`${SITE_URL}/review/2025-26`} />
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label="HMRC receipts" value={receipts ? formatGbpFromMillions(receipts.total) : "Not available"} detail={`Cash received in ${YEAR}.`} />
        <Stat label="Spending on services" value={spending?.totalServices == null ? "Not available" : formatBillions(spending.totalServices)} detail={topSpend ? `${topSpend.name} was ${formatPercent(topSpend.share)}.` : `PESA ${YEAR}.`} />
        <Stat label="ONS borrowing" value={borrowing == null ? "Not available" : formatGbpFromMillions(borrowing)} detail="J5II, April 2025 to March 2026, bulletin sign." />
      </div>
      <p className="mt-4 text-sm">
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/receipts">
          Receipts by tax
        </Link>
        ,{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/spending">
          spending by function
        </Link>{" "}
        and{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/borrowing">
          monthly borrowing
        </Link>
        .
      </p>
    </>
  );
}

function financialYearBorrowingMillions(months: { period: string; value: number }[]): number | null {
  const picked = months.filter((point) => point.period >= FROM && point.period <= TO);
  if (picked.length !== 12) return null;
  return picked.reduce((sum, point) => sum + -point.value, 0);
}
