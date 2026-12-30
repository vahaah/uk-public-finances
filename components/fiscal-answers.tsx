import Link from "next/link";

import { DataTable, Stat } from "@/components/blocks";
import {
  borrowingLeadSentence,
  borrowingWords,
  debtLeadSentence,
  deficitLeadSentence,
  deficitWords,
  formatYearAmount,
  type FiscalAnswers,
} from "@/lib/fiscal-answers";
import { formatGbpFromMillions, formatMonthLong, formatPercent } from "@/lib/format";

export function FiscalAnswerBoard({
  answers,
  emphasis,
}: {
  answers: FiscalAnswers;
  emphasis: "debt" | "borrowing";
}) {
  const debt = debtLeadSentence(answers);
  const deficit = deficitLeadSentence(answers);
  const borrowing = borrowingLeadSentence(answers);
  const fyWords = answers.financialYearBorrowingMillions == null ? null : borrowingWords(answers.financialYearBorrowingMillions);
  const monthWords = answers.borrowingLatestMillions == null ? null : borrowingWords(answers.borrowingLatestMillions);
  const deficitLatest = answers.currentBudgetDeficitLatestMillions == null ? null : deficitWords(answers.currentBudgetDeficitLatestMillions);
  return (
    <section id="answers" className="mb-8 scroll-mt-28" aria-labelledby="answers-title">
      <h2 id="answers-title" className="text-xl font-semibold tracking-tight">
        {emphasis === "debt" ? "UK national debt, deficit and borrowing" : "UK borrowing, deficit and national debt"}
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat
          href="/debt"
          label={answers.debtMonthLabel ? `National debt at end of ${answers.debtMonthLabel}` : "National debt"}
          value={answers.debtMillions == null ? "Not available" : formatGbpFromMillions(answers.debtMillions)}
          detail="Public sector net debt, excluding public sector banks. ONS KSE6."
        />
        <Stat
          href="/debt#ratio"
          label={answers.debtRatioMonthLabel ? `National debt as a share of GDP, ${answers.debtRatioMonthLabel}` : "National debt as a share of GDP"}
          value={answers.debtShareOfGdp == null ? "Not available" : `${formatPercent(answers.debtShareOfGdp)} of GDP`}
          detail={
            answers.debtExBoeShareOfGdp == null
              ? "ONS HF6X, excluding public sector banks."
              : `${formatPercent(answers.debtExBoeShareOfGdp)} of GDP excluding the Bank of England as well (CPOA)${
                  answers.debtExBoeMonthLabel ? `, ${answers.debtExBoeMonthLabel}` : ""
                }. CPOA is published as a percentage, not in pounds.`
          }
        />
        <Stat
          href="/borrowing"
          label={
            deficitLatest && answers.deficitMonthLabel
              ? `${deficitLatest.noun[0]?.toUpperCase()}${deficitLatest.noun.slice(1)}, ${answers.deficitMonthLabel}`
              : "Current budget deficit"
          }
          value={deficitLatest?.amount ?? "Not available"}
          detail={deficitLatest ? `${deficitLatest.noun}, ONS JW2T.` : "ONS JW2T."}
        />
        <Stat
          href="/borrowing"
          label={
            fyWords
              ? `${fyWords.noun === "surplus" ? "Surplus" : "Borrowing"} so far in ${answers.financialYear ?? "this financial year"}`
              : "Borrowing this financial year"
          }
          value={fyWords?.amount ?? "Not available"}
          detail={
            answers.financialYearThrough
              ? `Public sector net borrowing, April to ${formatMonthLong(answers.financialYearThrough)}. ONS J5II.`
              : "Public sector net borrowing. ONS J5II."
          }
        />
        <Stat
          href="/borrowing"
          label={
            monthWords && answers.borrowingMonthLabel
              ? `${monthWords.noun === "surplus" ? "Surplus" : "Borrowing"} in ${answers.borrowingMonthLabel}`
              : "Borrowing this month"
          }
          value={monthWords?.amount ?? "Not available"}
          detail="Public sector net borrowing in the latest month. ONS J5II."
        />
      </div>
      <div className="mt-4 max-w-[68ch] space-y-2 text-sm leading-6 text-neutral-800 dark:text-neutral-200">
        {debt ? <p>{debt}</p> : null}
        {deficit ? <p>{deficit}</p> : null}
        {borrowing ? <p>{borrowing}</p> : null}
        <p>
          Debt in pounds is ONS KSE6. The GDP ratios are HF6X, and CPOA excluding the Bank of England. CPOA is published as a percentage. The current budget deficit is JW2T. Borrowing is J5II. These figures update when a new ONS snapshot is published.
        </p>
      </div>
      {answers.borrowingByFinancialYear.length > 0 ? (
        <div id="by-year" className="mt-6 scroll-mt-28">
          <h3 className="text-sm font-medium">Borrowing by financial year</h3>
          <p className="mt-1 max-w-[68ch] text-sm text-neutral-800 dark:text-neutral-200">
            Complete financial years, summed from monthly ONS public sector net borrowing. The current year so far is in the figures above.
          </p>
          <DataTable
            caption={`Public sector net borrowing by financial year, ${answers.borrowingByFinancialYear[0]?.year ?? ""} to ${answers.borrowingByFinancialYear.at(-1)?.year ?? ""}, Office for National Statistics`}
            columns={["Financial year", "Public sector net borrowing"]}
            rows={answers.borrowingByFinancialYear.map((row) => [row.year, formatYearAmount(row.millions)])}
          />
        </div>
      ) : null}
      <p className="mt-4 text-sm">
        <Link className="underline decoration-neutral-400 underline-offset-4" href="/debt">
          UK national debt
        </Link>
        {" · "}
        <Link className="underline decoration-neutral-400 underline-offset-4" href="/debt/interest">
          Debt interest
        </Link>
        {" · "}
        <Link className="underline decoration-neutral-400 underline-offset-4" href="/borrowing">
          UK government borrowing
        </Link>
        {" · "}
        <Link className="underline decoration-neutral-400 underline-offset-4" href="/forecasts">
          OBR forecast
        </Link>
      </p>
    </section>
  );
}
