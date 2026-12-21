export type PercentilePoint = number | null;

export type Breakpoints = {
  bottom1: number | null;
  bottom5: number | null;
  bottom10: number | null;
  bottom25: number | null;
  bottom50: number | null;
  top50: number | null;
  top25: number | null;
  top10: number | null;
  top5: number | null;
  top1: number | null;
};

export type TaxShares = Breakpoints;

export type PercentileGroupId =
  | "top1"
  | "top5"
  | "top10"
  | "top25"
  | "top50"
  | "bottom50"
  | "bottom25"
  | "bottom10"
  | "bottom5"
  | "bottom1";

export type PercentilePlace = {
  percentile: number | null;
  exact: boolean;
  belowFirst: boolean;
  atOrAboveLast: boolean;
  lowerPercentile: number | null;
  upperPercentile: number | null;
};

const GROUP_LABEL: Record<PercentileGroupId, string> = {
  top1: "Top 1%",
  top5: "Top 5%",
  top10: "Top 10%",
  top25: "Top 25%",
  top50: "Top 50%",
  bottom50: "Bottom 50%",
  bottom25: "Bottom 25%",
  bottom10: "Bottom 10%",
  bottom5: "Bottom 5%",
  bottom1: "Bottom 1%",
};

/** Strip £, commas and spaces. A blank or non-numeric entry stays null. */
export function parseIncomeInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const numeric = trimmed.replace(/[£,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(numeric)) return null;
  const parsed = Number(numeric);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

/**
 * Place an income on HMRC Table 3.1a percentile points 1 to 99.
 * A published point is exact. Between two points the percentile is linear.
 */
export function placeOnPercentiles(income: number, points: readonly PercentilePoint[]): PercentilePlace {
  const first = firstKnown(points);
  const last = lastKnown(points);
  if (first == null || last == null) {
    return { percentile: null, exact: false, belowFirst: false, atOrAboveLast: false, lowerPercentile: null, upperPercentile: null };
  }
  if (income < first.value) {
    return { percentile: first.percentile, exact: false, belowFirst: true, atOrAboveLast: false, lowerPercentile: null, upperPercentile: first.percentile };
  }
  if (income >= last.value) {
    return {
      percentile: last.percentile,
      exact: income === last.value,
      belowFirst: false,
      atOrAboveLast: income > last.value,
      lowerPercentile: last.percentile,
      upperPercentile: null,
    };
  }
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    if (current == null) continue;
    const percentile = index + 1;
    if (income === current) {
      return { percentile, exact: true, belowFirst: false, atOrAboveLast: false, lowerPercentile: percentile, upperPercentile: percentile };
    }
    const next = nextKnown(points, index);
    if (!next) continue;
    if (income > current && income < next.value) {
      const span = next.value - current;
      const fraction = span === 0 ? 0 : (income - current) / span;
      return {
        percentile: percentile + fraction * (next.percentile - percentile),
        exact: false,
        belowFirst: false,
        atOrAboveLast: false,
        lowerPercentile: percentile,
        upperPercentile: next.percentile,
      };
    }
  }
  return { percentile: null, exact: false, belowFirst: false, atOrAboveLast: false, lowerPercentile: null, upperPercentile: null };
}

/**
 * Tightest official Table 2.4 group that contains this income.
 * A top-group breakpoint is the income at which that group begins.
 * A bottom-group breakpoint is the income at which that group ends.
 */
export function groupForIncome(income: number, breakpoints: Breakpoints): PercentileGroupId | null {
  if (breakpoints.top1 != null && income >= breakpoints.top1) return "top1";
  if (breakpoints.top5 != null && income >= breakpoints.top5) return "top5";
  if (breakpoints.top10 != null && income >= breakpoints.top10) return "top10";
  if (breakpoints.top25 != null && income >= breakpoints.top25) return "top25";
  const median = breakpoints.top50 ?? breakpoints.bottom50;
  if (median != null && income >= median) return "top50";
  if (breakpoints.bottom1 != null && income < breakpoints.bottom1) return "bottom1";
  if (breakpoints.bottom5 != null && income < breakpoints.bottom5) return "bottom5";
  if (breakpoints.bottom10 != null && income < breakpoints.bottom10) return "bottom10";
  if (breakpoints.bottom25 != null && income < breakpoints.bottom25) return "bottom25";
  if (median != null) return "bottom50";
  return null;
}

export function groupLabel(id: PercentileGroupId): string {
  return GROUP_LABEL[id];
}

export function taxShareForGroup(id: PercentileGroupId, shares: TaxShares): number | null {
  return shares[id];
}

export function formatPercentile(place: PercentilePlace): string {
  if (place.percentile == null) return "Not available";
  if (place.belowFirst) return `Below the ${ordinal(place.percentile)} percentile`;
  if (place.atOrAboveLast) return `At or above the ${ordinal(place.percentile)} percentile`;
  const digits = place.exact ? 0 : 1;
  return `${place.percentile.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function ordinal(value: number): string {
  const rounded = Math.round(value);
  const mod100 = rounded % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rounded}th`;
  switch (rounded % 10) {
    case 1:
      return `${rounded}st`;
    case 2:
      return `${rounded}nd`;
    case 3:
      return `${rounded}rd`;
    default:
      return `${rounded}th`;
  }
}

function firstKnown(points: readonly PercentilePoint[]): { percentile: number; value: number } | null {
  for (let index = 0; index < points.length; index += 1) {
    const value = points[index];
    if (value != null) return { percentile: index + 1, value };
  }
  return null;
}

function lastKnown(points: readonly PercentilePoint[]): { percentile: number; value: number } | null {
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const value = points[index];
    if (value != null) return { percentile: index + 1, value };
  }
  return null;
}

function nextKnown(points: readonly PercentilePoint[], after: number): { percentile: number; value: number } | null {
  for (let index = after + 1; index < points.length; index += 1) {
    const value = points[index];
    if (value != null) return { percentile: index + 1, value };
  }
  return null;
}
