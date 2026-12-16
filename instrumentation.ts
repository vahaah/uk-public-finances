import * as Sentry from "@sentry/nextjs";

export async function register(): Promise<void> {
  if (process.env.SENTRY_DSN) {
    if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
    if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
  }
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { submitIndexNowOnBoot } = await import("@/lib/indexnow-boot");
  await submitIndexNowOnBoot();
}

export const onRequestError = Sentry.captureRequestError;
