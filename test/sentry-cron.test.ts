import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { cronMonitor } from "@/lib/sentry-cron";

describe("sentry cron monitors", () => {
  it("names a monitor for each scheduled window and skips a forced run", () => {
    expect(cronMonitor("release", "07:05")?.slug).toBe("ons-psf");
    expect(cronMonitor("ons-followup", "12:30")?.schedule).toBe("30 9,12 18-23 * *");
    expect(cronMonitor("hmrc", "09:30")?.slug).toBe("hmrc-receipts");
    expect(cronMonitor("daily", "07:30")?.schedule).toBe("30 7 * * *");
    expect(cronMonitor("afternoon", "16:30")?.slug).toBe("obr-late");
    expect(cronMonitor("daily", "force")).toBeNull();
  });
});

describe("home page javascript", () => {
  it("does not import recharts or mark the page as a client component", () => {
    const source = readFileSync("app/page.tsx", "utf8");
    expect(source).not.toMatch(/^\s*["']use client["']/m);
    expect(source).not.toMatch(/from ["']recharts["']/);
    expect(source).toMatch(/lazy-charts/);
    expect(source).toMatch(/WhenVisible/);
  });
});
