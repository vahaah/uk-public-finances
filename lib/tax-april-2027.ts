import { readFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

const yearPair = z.object({ y202627: z.number(), y202728: z.number() });
const rateBand = z.object({ basic: z.number(), higher: z.number(), additional: z.number() });
const sourceSchema = z.object({
  publisher: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  updated: z.string().nullable(),
});
const revenueYear = z.object({ year: z.string().regex(/^\d{4}-\d{2}$/), million: z.number().nullable() });
const revenueMeasure = z.object({ measure: z.string().min(1), years: z.array(revenueYear).min(1) });

export const taxApril2027Schema = z.object({
  reviewed: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  annexUpdated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sources: z.object({
    annexA: sourceSchema,
    ootlar: sourceSchema,
    savingsProperty: sourceSchema,
    pensionsIht: sourceSchema,
    pensionsTechnical: sourceSchema,
    selfAssessment: sourceSchema,
    budget2026: sourceSchema,
  }),
  incomeTax: z.object({
    bands: z.object({
      basic: z.object({ from: z.number(), to: z.number() }),
      higher: z.object({ from: z.number(), to: z.number() }),
      additionalOver: z.number(),
    }),
    mainRates: z.object({ y202627: rateBand, y202728: rateBand }),
    savingsRates: z.object({
      y202627: rateBand.extend({ starting: z.number() }),
      y202728: rateBand.extend({ starting: z.number() }),
    }),
    propertyRates: z.object({
      y202627ChargedAtMainRates: z.literal(true),
      y202627: rateBand,
      y202728: rateBand,
    }),
    dividendRates: z.object({
      y202627: z.object({ ordinary: z.number(), upper: z.number(), additional: z.number() }),
      y202728: z.object({ ordinary: z.number(), upper: z.number(), additional: z.number() }),
    }),
    startingRateLimit: yearPair,
    personalAllowance: yearPair,
    personalAllowanceTaperFrom: z.number(),
    marriageAllowance: yearPair,
    dividendAllowance: yearPair,
    personalSavingsAllowance: z.object({ basic: yearPair, higher: yearPair }),
    marriedCouplesAllowance: z.object({ maximum: yearPair, minimum: yearPair, incomeLimit: yearPair }),
    blindPersonsAllowance: yearPair,
    tradingAllowance: yearPair,
    pensionsTaxAllowance: z.object({ fullUntil: z.number(), removedAt: z.number(), withdrawnPerPound: z.number() }),
  }),
  inheritanceTax: z.object({
    estateRate: yearPair,
    charityRate: yearPair,
    lifetimeRate: yearPair,
    nilRateBand: yearPair,
    residenceNilRateBand: yearPair,
    unusedPensionsFrom: z.literal("2027-04-06"),
    deathInServiceExcluded: z.literal(true),
    withholdPercent: z.number(),
    withholdMonths: z.number(),
    fundsUnder: z.number(),
  }),
  nationalInsurance: z.object({
    lelWeekly: yearPair,
    primaryThresholdWeekly: yearPair,
    secondaryThresholdWeekly: yearPair,
    upperEarningsLimitWeekly: yearPair,
    employeeMainRate: yearPair,
    employeeUpperRate: yearPair,
    employerRate: yearPair,
    employmentAllowance: yearPair,
    class2SmallProfits: yearPair,
    class2VoluntaryWeekly: yearPair,
    class3Weekly: yearPair,
    class4Lower: yearPair,
    class4Upper: yearPair,
    class4MainRate: yearPair,
    class4UpperRate: yearPair,
  }),
  capitalGains: z.object({
    basicRate: yearPair,
    higherRate: yearPair,
    annualExempt: yearPair,
    badrRate: yearPair,
    badrLifetimeLimit: yearPair,
    foundersReliefRate: z.number(),
    foundersReliefLifetimeLimit: z.number(),
    foundersReliefFrom: z.literal("2027-04-06"),
  }),
  isas: z.object({ adult: yearPair, junior: yearPair }),
  companyCar: z.object({ zeroEmissionPercent: yearPair }),
  revenue: z.object({
    propertyFurtherTwoPoints: revenueMeasure,
    savingsFurtherTwoPoints: revenueMeasure,
    pensionsInheritanceTax: revenueMeasure,
    tradingAllowance: revenueMeasure,
    badrLimit: revenueMeasure,
    foundersRelief: revenueMeasure,
    pensionsTaxAllowance: revenueMeasure,
  }),
  hmrcEstimates: z.object({
    propertyTaxpayersPercent: z.number(),
    propertyAverageRise: z.number(),
    savingsTaxpayersPercent: z.number(),
    savingsAverageRise: z.number(),
    pensionsEstatesWithWealth: z.number(),
    pensionsNewlyLiable: z.number(),
    pensionsPayMore: z.number(),
    pensionsAverageIncrease: z.number(),
  }),
  selfAssessment: z.object({
    taxYear: z.literal("2025-26"),
    onlineDeadline: z.literal("2027-01-31"),
    paperDeadline: z.literal("2026-10-31"),
    taxCodeDeadline: z.literal("2026-12-30"),
  }),
});

export type TaxApril2027 = z.infer<typeof taxApril2027Schema>;

export const APRIL_2027_PATH = "/taxes/april-2027";
export const TAX_YEAR_START = "2027-04-06";

export function loadTaxApril2027(): TaxApril2027 | null {
  try {
    const file = path.join(process.cwd(), "fixtures", "tax-april-2027.json");
    return taxApril2027Schema.parse(JSON.parse(readFileSync(file, "utf8")));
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
