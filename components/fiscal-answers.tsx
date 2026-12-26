import Link from "next/link";

import { DataTable, Stat } from "@/components/blocks";
import {
  borrowingLeadSentence,
  borrowingWords,
  debtLeadSentence,
  deficitLeadSentence,
  deficitWords,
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
  return (
    <section id="answers" className="mb-8 scroll-mt-28" aria-labelledby="answers-title">
      <h2 id="answers-title" className="text-xl font-semibold tracking-tight">
        {emphasis === "debt" ? "UK national debt, deficit and borrowing" : "UK borrowing, deficit and national debt"}
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Stat
          href="/debt"
          label={answers.monthLabel ? `National debt at end of ${answers.monthLabel}` : "National debt"}
          value={answers.debtMillions == null ? "Not available" : formatGbpFromMillions(answers.debtMillions)}
          detail="Public sector net debt, excluding public sector banks. ONS KSE6."
        />
        <Stat
          href="/debt#ratio"
          label="National debt as a share of GDP"
          value={answers.debtShareOfGdp == null ? "Not available" : `${formatPercent(answers.debtShareOfGdp)} of GDP`}
          detail={
            answers.debtExBoeShareOfGdp == null
              ? "ONS HF6X, excluding public sector banks."
              : `${formatPercent(answers.debtExBoeShareOfGdp)} of GDP excluding the Bank of England as well (CPOA). CPOA is published as a percentage, not in pounds.`
          }
        />
        <Stat
          href="/borrowing"
          label={answers.monthLabel ? `Current budget deficit, ${answers.monthLabel}` : "Current budget deficit"}
          value={
            answers.currentBudgetDeficitLatestMillions == null
              ? "Not available"
              : deficitWords(answers.currentBudgetDeficitLatestMillions).amount
          }
          detail={
            answers.currentBudgetDeficitLatestMillions == null
              ? "ONS JW2T."
              : `${deficitWords(answers.currentBudgetDeficitLatestMillions).noun}, ONS JW2T. Shown with the bulletin sign.`
          }
        />
        <Stat
          href="/borrowing"
          label={answers.financialYear ? `Borrowing so far in ${answers.financialYear}` : "Borrowing this financial year"}
          value={
            answers.financialYearBorrowingMillions == null
              ? "Not available"
              : borrowingWords(answers.financialYearBorrowingMillions).amount
          }
          detail={
            answers.financialYearThrough
              ? `Public sector net borrowing, April to ${formatMonthLong(answers.financialYearThrough)}. ONS J5II.`
              : "Public sector net borrowing. ONS J5II."
          }
        />
        <Stat
          href="/borrowing"
          label={answers.monthLabel ? `Borrowing in ${answers.monthLabel}` : "Borrowing this month"}
          value={answers.borrowingLatestMillions == null ? "Not available" : borrowingWords(answers.borrowingLatestMillions).amount}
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
            columns={["Financial year", "Public sector net borrowing"]}
            rows={answers.borrowingByFinancialYear.map((row) => [row.year, formatGbpFromMillions(row.millions)])}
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
