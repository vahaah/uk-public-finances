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

describe("health report timing", () => {
  it("leaves the cron route as the enqueue, and reports after the journals are written", () => {
    const route = readFileSync("app/api/cron/[source]/route.ts", "utf8");
    expect(route).not.toContain("reportHealth");
    expect(route).toContain("dailyRefreshWorkflow");
    expect(route).toContain("obrRefreshWorkflow");
    const source = readFileSync("lib/workflows/sources.ts", "utf8");
    const daily = source.slice(source.indexOf("export async function dailyRefreshWorkflow"), source.indexOf("export async function pricesWorkflow"));
    expect(daily.lastIndexOf("settle(")).toBeGreaterThan(-1);
    expect(daily.lastIndexOf("settle(")).toBeLessThan(daily.indexOf("reportHealthStep("));
    const obr = source.slice(source.indexOf("export async function obrRefreshWorkflow"));
    expect(obr.lastIndexOf("settle(")).toBeLessThan(obr.indexOf("reportHealthStep("));
    const helper = source.slice(source.indexOf("async function runAndReport"), source.indexOf("const DAILY_RUNS"));
    expect(helper.indexOf("settle(")).toBeLessThan(helper.indexOf("reportHealthStep("));
  });
});

describe("global error control", () => {
  it("uses the UI SDK button and loads the site styles", () => {
    const source = readFileSync("app/global-error.tsx", "utf8");
    expect(source).toContain('from "@ui-sdk/react/button"');
    expect(source).toContain('import "./globals.css"');
    expect(source).toContain("Try again");
    expect(source).not.toMatch(/<button[\s>]/);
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
