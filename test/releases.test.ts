import { describe, expect, it } from "vitest";

import { cronPlan } from "@/lib/cron-plan";
import { evaluateSlot } from "@/lib/clock";
import { checkManifest, compositeReleaseId, releaseIdFor, type ReleaseRecord } from "@/lib/releases";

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

  it("appends a new PESA id when only a constituent release changes", () => {
    const pesaDate = "2026-07-16T10:34:00+01:00";
    const constituents = [
      { name: "deflators", releaseDate: "2026-10-29T12:28:09Z" },
      { name: "forecasts", releaseDate: "2026-10-21T09:00:03Z" },
      { name: "dfe", releaseDate: "2026-10-26" },
    ];
    const oldHash = "a".repeat(64);
    const newHash = "b".repeat(64);
    const previousId = compositeReleaseId("pesa", pesaDate, constituents, oldHash);
    const refreshed = compositeReleaseId(
      "pesa",
      pesaDate,
      constituents.map((part) => (part.name === "deflators" ? { ...part, releaseDate: "2026-11-30T09:00:00Z" } : part)),
      newHash,
    );
    expect(refreshed).not.toBe(previousId);
    expect(refreshed.startsWith(`pesa@${pesaDate}+`)).toBe(true);
    expect(refreshed).toContain("deflators@2026-11-30T09:00:00Z");
    expect(compositeReleaseId("pesa", pesaDate, constituents, oldHash)).not.toBe(
      compositeReleaseId("pesa", pesaDate, constituents, newHash),
    );
    const previous = { releaseId: previousId, sourceId: "pesa" as const, publishedAt: pesaDate, sha256: oldHash };
    const current = { releaseId: refreshed, sourceId: "pesa" as const, publishedAt: pesaDate, sha256: newHash };
    expect(checkManifest([previous, current], [current], [previous])).toEqual([]);
    expect(checkManifest([{ ...previous, sha256: newHash }], [{ ...previous, sha256: newHash }], [previous])[0]).toMatch(/edited/);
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
