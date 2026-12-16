import { timingSafeEqual } from "node:crypto";

import { head, put } from "@vercel/blob";
import { start } from "workflow/api";

import { cronPlan, type CronWork } from "@/lib/cron-plan";
import { reportHealth, runCron } from "@/lib/sentry-cron";
import { evaluateSlot, londonParts, type Slot, type SlotRun } from "@/lib/clock";
import {
  DAILY_WORKFLOWS,
  budgetsObrWorkflow,
  hmrcReceiptsWorkflow,
  obrDatabankWorkflow,
  onsPsfWorkflow,
} from "@/lib/workflows/sources";

export const runtime = "nodejs";

const memory = new Map<Slot, SlotRun>();

export async function GET(
  request: Request,
  context: { params: Promise<{ source: string }> },
): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || !header || !bearerMatches(header, secret)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const { source } = await context.params;
  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";
  const plan = cronPlan(source, url.searchParams.get("slot"));
  if ("error" in plan) {
    return Response.json({ ok: false, error: "unknown cron", reason: plan.error }, { status: 404 });
  }
  const { slot } = plan;
  const decision = force
    ? { run: true as const, londonDate: londonParts().date, reason: "Forced run.", window: "force" }
    : evaluateSlot({ slot, lastRun: await readMarker(slot) });
  if (!decision.run) {
    return Response.json({ ok: true, skipped: true, slot, reason: decision.reason });
  }
  await writeMarker(slot, decision.londonDate, decision.window);
  try {
    const runs = await runCron(slot, decision.window, async () => {
      const settled = await Promise.allSettled(workflowsFor(plan.work).map((workflow) => start(workflow, [{ force }])));
      const started = settled.map((result) =>
        result.status === "fulfilled"
          ? { ok: true, runId: result.value.runId }
          : { ok: false, error: result.reason instanceof Error ? result.reason.message : String(result.reason) },
      );
      if (started.some((run) => !run.ok)) {
        throw new Error(started.filter((run) => !run.ok).map((run) => ("error" in run ? run.error : "failed")).join("; "));
      }
      return started;
    });
    await reportHealth();
    return Response.json({ ok: true, slot, reason: decision.reason, runs });
  } catch (error) {
    await reportHealth();
    const message = error instanceof Error ? error.message : "Workflow failed to start";
    return Response.json({ ok: false, slot, reason: decision.reason, runs: [{ ok: false, error: message }] }, { status: 500 });
  }
}

function workflowsFor(work: CronWork) {
  switch (work) {
    case "ons-psf":
      return [onsPsfWorkflow];
    case "daily":
      return [...DAILY_WORKFLOWS];
    case "hmrc-receipts":
      return [hmrcReceiptsWorkflow];
    case "obr":
      return [obrDatabankWorkflow, budgetsObrWorkflow];
    default: {
      const neverWork: never = work;
      return neverWork;
    }
  }
}

function bearerMatches(header: string, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

async function readMarker(slot: Slot): Promise<SlotRun | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return memory.get(slot) ?? null;
  try {
    const blob = await head(`cron/${slot}.json`);
    const body = (await fetch(blob.url, { cache: "no-store" }).then((response) => response.json())) as {
      londonDate?: string;
      window?: string;
    };
    if (!body.londonDate) return null;
    return { londonDate: body.londonDate, slot, window: typeof body.window === "string" ? body.window : undefined };
  } catch {
    return memory.get(slot) ?? null;
  }
}

async function writeMarker(slot: Slot, londonDate: string, window: string): Promise<void> {
  memory.set(slot, { londonDate, slot, window });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  await put(`cron/${slot}.json`, JSON.stringify({ londonDate, slot, window }), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
    contentType: "application/json",
  });
}
