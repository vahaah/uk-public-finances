import type { Slot } from "@/lib/clock";
import { loadHealth } from "@/lib/store";

type Monitor = { slug: string; schedule: string };

/** London crontab. Both follow-up hours share one monitor. A forced run is not a schedule. */
const MONITORS: Record<string, Monitor> = {
  "release:07:05": { slug: "ons-psf", schedule: "5 7 18-23 * *" },
  "ons-followup:09:30": { slug: "ons-psf-followup", schedule: "30 9,12 18-23 * *" },
  "ons-followup:12:30": { slug: "ons-psf-followup", schedule: "30 9,12 18-23 * *" },
  "hmrc:09:30": { slug: "hmrc-receipts", schedule: "30 9,12 19-25 * *" },
  "hmrc:12:30": { slug: "hmrc-receipts", schedule: "30 9,12 19-25 * *" },
  "daily:07:30": { slug: "daily", schedule: "30 7 * * *" },
  "afternoon:14:00": { slug: "obr-afternoon", schedule: "0 14 * * *" },
  "afternoon:16:30": { slug: "obr-late", schedule: "30 16 * * *" },
};

const HEALTH_MONITOR = {
  schedule: { type: "crontab" as const, value: "30 7 * * *" },
  timezone: "Europe/London",
  checkinMargin: 25,
  maxRuntime: 5,
  failureIssueThreshold: 1,
  recoveryThreshold: 1,
};

export function cronMonitor(slot: Slot, window: string): Monitor | null {
  return MONITORS[`${slot}:${window}`] ?? null;
}

export async function runCron<T>(slot: Slot, window: string, run: () => Promise<T>): Promise<T> {
  const monitor = cronMonitor(slot, window);
  if (!process.env.SENTRY_DSN || !monitor) return run();
  const Sentry = await import("@sentry/nextjs");
  return Sentry.withMonitor(monitor.slug, run, {
    schedule: { type: "crontab", value: monitor.schedule },
    timezone: "Europe/London",
    checkinMargin: 25,
    maxRuntime: 20,
    failureIssueThreshold: 1,
    recoveryThreshold: 1,
  });
}

/** Runs after a workflow has written its health journal. `ok: false` opens a Sentry issue once the DSN is set. */
export async function reportHealthStep(): Promise<void> {
  "use step";
  await reportHealth();
}

/** One check-in for the health report. `ok: false` opens a Sentry issue once the DSN is set. */
export async function reportHealth(): Promise<void> {
  if (!process.env.SENTRY_DSN) return;
  const health = await loadHealth();
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureCheckIn({ monitorSlug: "data-health", status: health.ok ? "ok" : "error" }, HEALTH_MONITOR);
  if (health.ok) return;
  Sentry.captureMessage("Data health is not ok", {
    level: "error",
    fingerprint: ["data-health"],
    extra: {
      sources: health.sources
        .filter((source) => source.critical && source.status !== "ok")
        .map((source) => ({ source: source.source, status: source.status, releaseDate: source.releaseDate })),
    },
  });
}
