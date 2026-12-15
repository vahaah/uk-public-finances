import Link from "next/link";

import type { CentralForecast } from "@/lib/budgets/economy-forecast";
import type { FiscalEvent } from "@/lib/budgets/events";
import { eventLabel } from "@/lib/budgets/events";
import { formatBillions, formatPercent } from "@/lib/format";

type Headroom = { eventDate: string | null; rule: string; headroomBn: number | null };

/** Figures this event's OBR forecast actually contains. Missing series are left out. */
export function BudgetSummary({
  event,
  central,
  headroom,
  vintage,
}: {
  event: FiscalEvent;
  central: CentralForecast | null;
  headroom: Headroom[];
  vintage: string | null;
}) {
  const own = central?.currentLabel && vintage && centralMatches(event, vintage) ? central : null;
  const margins = headroom.filter((row) => row.eventDate === event.date && row.headroomBn != null);
  const figures: { label: string; value: string }[] = [];
  if (own) {
    const borrowing = own.borrowing[0];
    const gdp = own.gdp[0];
    const cpi = gdp ? own.cpi.find((point) => point.period === gdp.period) : null;
    const unemployment = gdp ? own.unemployment.find((point) => point.period === gdp.period) : null;
    const rate = gdp ? own.bankRate.find((point) => point.period === `${gdp.period}Q4`) : null;
    if (borrowing) figures.push({ label: `Borrowing forecast, ${borrowing.period}`, value: formatBillions(borrowing.value) });
    if (gdp) figures.push({ label: `Real GDP growth, ${gdp.period}`, value: formatPercent(gdp.value) });
    if (cpi) figures.push({ label: `CPI inflation, ${cpi.period}`, value: formatPercent(cpi.value) });
    if (unemployment) figures.push({ label: `Unemployment rate, ${unemployment.period}`, value: formatPercent(unemployment.value) });
    if (rate?.current != null) figures.push({ label: `Bank Rate, ${rate.period.slice(0, 4)} Q4`, value: formatPercent(rate.current) });
  }
  for (const row of margins) figures.push({ label: `Headroom, ${row.rule}`, value: formatBillions(row.headroomBn ?? 0) });
  if (figures.length === 0) return null;
  const label = eventLabel(event);
  return (
    <section className="mb-8" aria-labelledby="summary-in-numbers">
      <h2 id="summary-in-numbers" className="text-xl font-semibold tracking-tight">
        {label}: summary in numbers
      </h2>
      <p className="mt-2 max-w-[68ch] text-sm leading-6 text-neutral-800 dark:text-neutral-200">
        {own
          ? `The OBR's ${own.currentLabel} forecast, published with ${label}.`
          : `Headroom against the fiscal targets, as stated for this event in the ${vintage ?? "later"} Economic and fiscal outlook.`}{" "}
        <Link className="underline decoration-neutral-500 underline-offset-4" href="/forecasts/economy">
          Economy forecast
        </Link>
        .
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {figures.map((figure) => (
          <div key={figure.label} className="border border-neutral-200 p-3 dark:border-neutral-800">
            <dt className="text-xs text-neutral-700 dark:text-neutral-300">{figure.label}</dt>
            <dd className="mt-1 text-lg font-medium tabular-nums">{figure.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function centralMatches(event: FiscalEvent, vintage: string): boolean {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [month, year] = vintage.split(" ");
  const prefix = `${year}-${String(months.indexOf(month ?? "") + 1).padStart(2, "0")}`;
  return event.date.startsWith(prefix);
}
