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
