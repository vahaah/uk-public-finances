import {
  clearValidationFailure,
  recordPending,
  recordValidationFailure,
  pingIndexNow,
  revalidateDashboard,
  runBoe,
  runDmo,
  runHmrc,
  runIncomeTax,
  runIncomePercentiles,
  runBudgetsEvents,
  runBudgetsObr,
  runObr,
  runOns,
  runPesa,
  runOfgem,
  runPrices,
  runTaxRates,
  reportHealthStep,
} from "@/lib/workflows/steps";
import type { SourceId } from "@/lib/schema";

type Input = { force?: boolean };
type Runner = (force: boolean) => Promise<Record<string, unknown>>;

async function settle(sourceId: SourceId, run: Runner, force: boolean): Promise<Record<string, unknown>> {
  try {
    const result = await run(force);
    // Every successful check rewrites the journal, so its timestamp shows the update step is still running.
    if (result.status === "pending") await recordPending(sourceId);
    else if (result.status === "validation_failed") await recordValidationFailure(sourceId, typeof result.error === "string" ? result.error : "Validation failed");
    else if (typeof result.partialError === "string") await recordValidationFailure(sourceId, result.partialError);
    else await clearValidationFailure(sourceId);
    if (result.status === "updated") {
      await revalidateDashboard();
      await pingIndexNow(sourceId);
    }
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Source fetch failed";
    await recordValidationFailure(sourceId, message);
    return { status: "error", error: message };
  }
}

async function runAndReport(sourceId: SourceId, run: Runner, force: boolean): Promise<Record<string, unknown>> {
  const result = await settle(sourceId, run, force);
  await reportHealthStep();
  return result;
}

const DAILY_RUNS: { sourceId: SourceId; run: Runner }[] = [
  { sourceId: "ons-psf", run: runOns },
  { sourceId: "ons-prices", run: runPrices },
  { sourceId: "hmrc-receipts", run: runHmrc },
  { sourceId: "pesa", run: runPesa },
  { sourceId: "hmrc-income-tax", run: runIncomeTax },
  { sourceId: "hmrc-income-percentiles", run: runIncomePercentiles },
  { sourceId: "hmt-tax-rates", run: runTaxRates },
  { sourceId: "boe-yields", run: runBoe },
  { sourceId: "dmo-gilts", run: runDmo },
  { sourceId: "obr-databank", run: runObr },
  { sourceId: "budgets-events", run: runBudgetsEvents },
  { sourceId: "budgets-obr", run: runBudgetsObr },
  { sourceId: "ofgem-cap", run: runOfgem },
];

/** One workflow so the health report runs after every daily journal write, not after the first. */
export async function dailyRefreshWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  const force = Boolean(input.force);
  const results = [];
  for (const item of DAILY_RUNS) results.push(await settle(item.sourceId, item.run, force));
  await reportHealthStep();
  return { status: "checked", results };
}

export async function pricesWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("ons-prices", runPrices, Boolean(input.force));
}

export async function onsPsfWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("ons-psf", runOns, Boolean(input.force));
}

export async function hmrcReceiptsWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("hmrc-receipts", runHmrc, Boolean(input.force));
}

export async function pesaWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("pesa", runPesa, Boolean(input.force));
}

export async function incomeTaxWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("hmrc-income-tax", runIncomeTax, Boolean(input.force));
}

export async function incomePercentilesWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("hmrc-income-percentiles", runIncomePercentiles, Boolean(input.force));
}

export async function taxRatesWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("hmt-tax-rates", runTaxRates, Boolean(input.force));
}

export async function boeYieldsWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("boe-yields", runBoe, Boolean(input.force));
}

export async function dmoGiltsWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("dmo-gilts", runDmo, Boolean(input.force));
}

export async function obrDatabankWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("obr-databank", runObr, Boolean(input.force));
}

export async function budgetsEventsWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("budgets-events", runBudgetsEvents, Boolean(input.force));
}

export async function budgetsObrWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("budgets-obr", runBudgetsObr, Boolean(input.force));
}

export async function ofgemCapWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  return runAndReport("ofgem-cap", runOfgem, Boolean(input.force));
}

/** Both OBR jobs share one report, after both journals exist. */
export async function obrRefreshWorkflow(input: Input): Promise<Record<string, unknown>> {
  "use workflow";
  const force = Boolean(input.force);
  const databank = await settle("obr-databank", runObr, force);
  const budgets = await settle("budgets-obr", runBudgetsObr, force);
  await reportHealthStep();
  return { status: "checked", databank, budgets };
}
