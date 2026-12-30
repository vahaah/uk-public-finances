export type Unit = "pct" | "pct2" | "bn" | "pctGdp" | "pp" | "count" | "gbp";

export function formatUnit(value: number | null | undefined, unit: Unit): string {
  if (value == null || !Number.isFinite(value)) return "n/a";
  const decimals = unit === "count" || unit === "gbp" ? 0 : unit === "pp" || unit === "pct2" ? 2 : 1;
  const rounded = Number(value.toFixed(decimals));
  const abs = Math.abs(rounded);
  const sign = rounded < 0 ? "−" : "";
  if (unit === "bn") return `${sign}£${abs.toLocaleString("en-GB", { maximumFractionDigits: 1, minimumFractionDigits: 1 })}bn`;
  if (unit === "pctGdp") return `${sign}${abs.toFixed(1)}% of GDP`;
  if (unit === "gbp") return `${sign}£${abs.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;
  if (unit === "count") return `${sign}${abs.toFixed(0)}`;
  if (unit === "pp") return `${sign}${abs.toFixed(2)} pp of GDP`;
  return `${sign}${abs.toFixed(decimals)}%`;
}

/** True when a unit suffix is repeated, such as "of GDP of GDP" or "bn bn". */
export function hasDuplicateUnitSuffix(text: string): boolean {
  return /(?:% of GDP|pp of GDP|of GDP|£[\d,.]+bn)\s+(?:of GDP|bn)\b/.test(text);
}

/** Screen-reader takeaway for the debt forecast-versus-outturn chart. `formatUnit(..., "pctGdp")` already includes "of GDP". */
export function debtVsOutturnTakeaway(input: {
  period: string;
  outturn: number | null | undefined;
  vintage: string;
  forecast: number | null | undefined;
  gap: number | null;
}): string {
  const gapText =
    input.gap != null && input.gap !== 0
      ? `, an ${input.gap < 0 ? "over" : "under"}-forecast of ${Math.abs(input.gap).toFixed(1)} percentage points`
      : "";
  return `For ${input.period}, debt was ${formatUnit(input.outturn, "pctGdp")}. The ${input.vintage} forecast was ${formatUnit(input.forecast, "pctGdp")}${gapText}.`;
}

