import { readFileSync } from "node:fs";
import path from "node:path";

import { taxApril2027Schema, type TaxApril2027 } from "@/lib/tax-april-2027-schema";

export { taxApril2027Schema, type TaxApril2027 };

export const APRIL_2027_PATH = "/taxes/april-2027";
export const TAX_YEAR_START = "2027-04-06";

export const TAX_RATES_SOURCE = "hmt-tax-rates" as const;
export const TAX_RATES_RAW = "fixtures/raw/hmt/april-2027-tax-rates.json";

export function parseTaxApril2027(raw: unknown): TaxApril2027 {
  return taxApril2027Schema.parse(raw);
}

/** Reads the committed snapshot envelope. Pages should call `readSnapshot("hmt-tax-rates")`. */
export function loadTaxApril2027(): TaxApril2027 | null {
  try {
    const file = path.join(process.cwd(), "fixtures", "snapshots", "hmt-tax-rates.json");
    const snapshot = JSON.parse(readFileSync(file, "utf8")) as { data?: unknown };
    return taxApril2027Schema.parse(snapshot.data);
  } catch {
    return null;
  }
}

export function formatRate(value: number): string {
  return `${value.toLocaleString("en-GB", { maximumFractionDigits: 2 })}%`;
}

export function formatPounds(value: number): string {
  const digits = Number.isInteger(value) ? 0 : 2;
  return `£${value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

export function formatMillion(value: number | null): string {
  if (value == null) return "—";
  if (value === 0) return "£0m";
  const sign = value > 0 ? "+" : "−";
  return `${sign}£${Math.abs(value).toLocaleString("en-GB")}m`;
}

export function rateChartPoints(data: TaxApril2027): { period: string; current: number; previous: number }[] {
  const current = data.incomeTax;
  return [
    { period: "Main basic", previous: current.mainRates.y202627.basic, current: current.mainRates.y202728.basic },
    { period: "Main higher", previous: current.mainRates.y202627.higher, current: current.mainRates.y202728.higher },
    { period: "Main additional", previous: current.mainRates.y202627.additional, current: current.mainRates.y202728.additional },
    { period: "Savings basic", previous: current.savingsRates.y202627.basic, current: current.savingsRates.y202728.basic },
    { period: "Savings higher", previous: current.savingsRates.y202627.higher, current: current.savingsRates.y202728.higher },
    { period: "Savings additional", previous: current.savingsRates.y202627.additional, current: current.savingsRates.y202728.additional },
    { period: "Property basic", previous: current.propertyRates.y202627.basic, current: current.propertyRates.y202728.basic },
    { period: "Property higher", previous: current.propertyRates.y202627.higher, current: current.propertyRates.y202728.higher },
    { period: "Property additional", previous: current.propertyRates.y202627.additional, current: current.propertyRates.y202728.additional },
  ];
}

export function revenueChartPoints(data: TaxApril2027): { period: string; current: number | null; previous: number | null }[] {
  const savings = new Map(data.revenue.savingsFurtherTwoPoints.years.map((row) => [row.year, row.million]));
  const property = new Map(data.revenue.propertyFurtherTwoPoints.years.map((row) => [row.year, row.million]));
  const years = [...new Set([...savings.keys(), ...property.keys()])];
  return years.map((year) => ({
    period: year,
    previous: savings.get(year) ?? null,
    current: property.get(year) ?? null,
  }));
}
