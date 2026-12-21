"use client";

import { Toggle, ToggleGroup } from "@ui-sdk/react/toggle";
import { parseAsString, useQueryState } from "nuqs";
import { Suspense, useMemo } from "react";

import { CiteShare } from "@/components/cite-share";
import { formatPercent, formatPounds } from "@/lib/format";
import {
  formatPercentile,
  groupForIncome,
  groupLabel,
  ordinal,
  parseIncomeInput,
  placeOnPercentiles,
  taxShareForGroup,
  type Breakpoints,
  type PercentilePoint,
  type TaxShares,
} from "@/lib/percentiles";
import { SITE_URL } from "@/lib/site";

export type PercentileLookupData = {
  outturnYear: string;
  points: PercentilePoint[];
  sharesYear: string;
  sharesProjected: boolean;
  breakpoints: Breakpoints;
  taxShares: TaxShares;
};

export function PercentileLookup({ data }: { data: PercentileLookupData }) {
  return (
    <Suspense fallback={<p className="text-sm">Loading the lookup.</p>}>
      <LookupInner data={data} />
    </Suspense>
  );
}

function LookupInner({ data }: { data: PercentileLookupData }) {
  const [incomeText, setIncome] = useQueryState("income", parseAsString.withDefault(""));
  const income = parseIncomeInput(incomeText ?? "");
  const result = useMemo(() => (income == null ? null : lookup(income, data)), [income, data]);
  const presets = [
    { label: "Median", value: data.breakpoints.top50 },
    { label: "Top 10%", value: data.breakpoints.top10 },
    { label: "Top 5%", value: data.breakpoints.top5 },
    { label: "Top 1%", value: data.breakpoints.top1 },
  ].filter((item): item is { label: string; value: number } => item.value != null);

  return (
    <div className="max-w-3xl">
      <label className="block text-sm" htmlFor="taxpayer-income">
        Income before tax, £
        <input
          id="taxpayer-income"
          className="mt-1 h-11 w-full rounded-md border border-neutral-300 bg-white px-2 tabular-nums sm:h-9 dark:border-neutral-700 dark:bg-neutral-950"
          inputMode="decimal"
          autoComplete="off"
          value={incomeText ?? ""}
          onChange={(event) => setIncome(event.target.value)}
        />
      </label>
      {presets.length > 0 ? (
        <ToggleGroup
          aria-label="Income presets"
          deselectable
          value={income == null ? [] : presets.filter((item) => item.value === income).map((item) => String(item.value))}
          onValueChange={(next) => {
            const picked = next[0];
            void setIncome(picked ?? "");
          }}
          className="mt-3 flex flex-wrap gap-2"
        >
          {presets.map((item) => (
            <Toggle
              key={item.label}
              value={String(item.value)}
              className={(state) =>
                `inline-flex h-11 items-center rounded-md border px-3 text-xs sm:h-8 ${state.pressed ? "border-neutral-950 bg-neutral-100 font-medium dark:border-white dark:bg-neutral-800" : "border-neutral-300 dark:border-neutral-700"}`
              }
            >
              {item.label} {formatPounds(item.value)}
            </Toggle>
          ))}
        </ToggleGroup>
      ) : null}
      <div className="mt-6 border border-neutral-200 p-6 dark:border-neutral-800" aria-live="polite">
        {incomeText && income == null ? (
          <p className="text-sm leading-6">Enter a pre-tax income in pounds, using digits only.</p>
        ) : result ? (
          <Result data={data} income={income!} result={result} />
        ) : (
          <p className="text-sm leading-6 text-neutral-800 dark:text-neutral-200">
            Enter an income to see the percentile among income taxpayers, the published breakpoints, and the share of income tax paid by that percentile group.
          </p>
        )}
      </div>
    </div>
  );
}

function lookup(income: number, data: PercentileLookupData) {
  const place = placeOnPercentiles(income, data.points);
  const group = groupForIncome(income, data.breakpoints);
  return { place, group, taxShare: group ? taxShareForGroup(group, data.taxShares) : null };
}

function Result({
  data,
  income,
  result,
}: {
  data: PercentileLookupData;
  income: number;
  result: NonNullable<ReturnType<typeof lookup>>;
}) {
  const percentileText = percentileSentence(result.place);
  const groupText = result.group ? groupLabel(result.group) : null;
  const shareText = result.taxShare == null ? "not available" : formatPercent(result.taxShare);
  const yearNote = data.sharesProjected ? "HMRC projection" : "HMRC outturn";
  const sentence = `${formatPounds(income)} is ${percentileText} among UK income taxpayers in ${data.outturnYear}. In ${data.sharesYear} (${yearNote}), that income is in the ${groupText ?? "published"} group, which pays ${shareText} of income tax.`;
  const url = `${SITE_URL}/taxpayers/percentiles?income=${encodeURIComponent(String(income))}`;
  return (
    <>
      <p className="font-sans text-3xl font-semibold tabular-nums tracking-tight">
        {headlinePercentile(result.place)}
      </p>
      <p className="mt-2 text-sm leading-6">{sentence}</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <Fact label={`Median, ${data.sharesYear}`} value={money(data.breakpoints.top50)} />
        <Fact label={`Top 10% starts at, ${data.sharesYear}`} value={money(data.breakpoints.top10)} />
        <Fact label={`Top 5% starts at, ${data.sharesYear}`} value={money(data.breakpoints.top5)} />
        <Fact label={`Top 1% starts at, ${data.sharesYear}`} value={money(data.breakpoints.top1)} />
        <Fact label={`Share of income tax paid by the ${groupText ?? "group"}`} value={result.taxShare == null ? "Not available" : formatPercent(result.taxShare)} />
      </dl>
      <p className="mt-3 text-xs leading-5 text-neutral-700 dark:text-neutral-300">
        The percentile uses HMRC Table 3.1a for {data.outturnYear}. The breakpoints and tax shares use HMRC Table 2.4 for {data.sharesYear}
        {data.sharesProjected ? ", which HMRC publishes as a projection" : ""}. The figure stays in this page’s address so the result can be shared. Nothing is stored on the server.
      </p>
      <CiteShare
        sentence={sentence}
        citation={`${sentence} Source: HM Revenue & Customs, Table 3.1a and Table 2.4. Via budget.vahaah.com/taxpayers/percentiles.`}
        url={url}
      />
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-neutral-700 dark:text-neutral-300">{label}</dt>
      <dd className="mt-1 text-lg font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function percentileSentence(place: ReturnType<typeof placeOnPercentiles>): string {
  if (place.percentile == null) return "not placed on the published percentile points";
  if (place.belowFirst) return `below the ${ordinal(place.percentile)} percentile`;
  if (place.atOrAboveLast) return `at or above the ${ordinal(place.percentile)} percentile`;
  if (place.exact) return `at the ${ordinal(place.percentile)} percentile`;
  return `between the ${ordinal(place.lowerPercentile ?? place.percentile)} and ${ordinal(place.upperPercentile ?? place.percentile)} percentiles, at about percentile ${place.percentile.toLocaleString("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}`;
}

function headlinePercentile(place: ReturnType<typeof placeOnPercentiles>): string {
  if (place.percentile == null) return "Not available";
  if (place.belowFirst || place.atOrAboveLast) return formatPercentile(place);
  if (place.exact) return `${ordinal(place.percentile)} percentile`;
  return `${place.percentile.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} percentile`;
}

function money(value: number | null): string {
  return value == null ? "Not available" : formatPounds(value);
}
