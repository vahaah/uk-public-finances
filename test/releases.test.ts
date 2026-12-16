import { describe, expect, it } from "vitest";

import { cronPlan } from "@/lib/cron-plan";
import { evaluateSlot } from "@/lib/clock";
import { checkManifest, releaseIdFor, type ReleaseRecord } from "@/lib/releases";

const row = (patch: Partial<ReleaseRecord> = {}): ReleaseRecord => ({
  releaseId: "ons-psf@2026-10-20T23:00:00.000Z",
  sourceId: "ons-psf",
  publishedAt: "2026-10-20T23:00:00.000Z",
  sha256: "a".repeat(64),
  ...patch,
});

describe("release ids", () => {
  it("keeps a publisher date and uses the hash when there is no date", () => {
    expect(releaseIdFor("ons-psf", "2026-10-20T23:00:00.000Z", "abc")).toBe("ons-psf@2026-10-20T23:00:00.000Z");
    expect(releaseIdFor("budgets-events", null, "abc")).toBe("budgets-events@abc");
  });

  it("refuses an edit or a deletion and accepts an append", () => {
    const baseline = [row()];
    expect(checkManifest([row({ sha256: "b".repeat(64) })], [row({ sha256: "b".repeat(64) })], baseline)[0]).toMatch(/edited/);
    expect(checkManifest([], [], baseline)[0]).toMatch(/removed/);
    const added = row({
      releaseId: "ons-psf@2026-11-20T23:00:00.000Z",
      publishedAt: "2026-11-20T23:00:00.000Z",
      sha256: "c".repeat(64),
    });
    expect(checkManifest([row(), added], [row(), added], baseline)).toEqual([]);
  });

  it("asks for a row when the snapshot is not in the manifest", () => {
    const current = [row()];
    expect(checkManifest([], current, null)[0]).toMatch(/append/);
  });
});

describe("release-day slots", () => {
  it("runs the late ONS and HMRC windows once each, and an afternoon OBR window the same day", () => {
    const morning = evaluateSlot({ slot: "ons-followup", now: new Date("2026-01-21T09:32:00.000Z"), lastRun: null });
    expect(morning.run).toBe(true);
    if (morning.run) expect(morning.window).toBe("09:30");
    const again = evaluateSlot({
      slot: "ons-followup",
      now: new Date("2026-01-21T09:40:00.000Z"),
      lastRun: { londonDate: "2026-01-21", slot: "ons-followup", window: "09:30" },
    });
    expect(again.run).toBe(false);
    const noon = evaluateSlot({
      slot: "hmrc",
      now: new Date("2026-01-21T12:32:00.000Z"),
      lastRun: { londonDate: "2026-01-21", slot: "hmrc", window: "09:30" },
    });
    expect(noon.run).toBe(true);
    if (noon.run) expect(noon.window).toBe("12:30");
    const afternoon = evaluateSlot({ slot: "afternoon", now: new Date("2026-03-03T14:05:00.000Z"), lastRun: null });
    expect(afternoon.run).toBe(true);
    if (afternoon.run) expect(afternoon.window).toBe("14:00");
  });
});

describe("cron plan", () => {
  it("binds each path to its slot", () => {
    expect(cronPlan("ons-psf", "ons-followup")).toEqual({ work: "ons-psf", slot: "ons-followup" });
    expect(cronPlan("hmrc-receipts", null)).toEqual({ work: "hmrc-receipts", slot: "hmrc" });
    expect(cronPlan("obr", "afternoon")).toEqual({ work: "obr", slot: "afternoon" });
    expect(cronPlan("daily", "release")).toEqual({ error: "daily does not run the release slot." });
    expect(cronPlan("nope", null)).toEqual({ error: "No cron named nope." });
  });
});
