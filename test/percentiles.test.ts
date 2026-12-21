import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { pickPercentilePointsWorkbook, pickPercentileSharesWorkbook } from "@/lib/govuk";
import { parseIncomePercentiles } from "@/lib/parsers/percentiles";
import { groupForIncome, parseIncomeInput, placeOnPercentiles } from "@/lib/percentiles";

const root = process.cwd();

function load() {
  const pointsContent = JSON.parse(readFileSync(path.join(root, "fixtures/raw/govuk/percentile-points-content.json"), "utf8"));
  const sharesContent = JSON.parse(readFileSync(path.join(root, "fixtures/raw/govuk/percentile-shares-content.json"), "utf8"));
  const pointsFile = pickPercentilePointsWorkbook(pointsContent);
  const sharesFile = pickPercentileSharesWorkbook(sharesContent);
  return parseIncomePercentiles(
    readFileSync(path.join(root, "fixtures/raw/hmrc/percentile-points.ods")),
    readFileSync(path.join(root, "fixtures/raw/hmrc/percentile-shares.ods")),
    {
      points: {
        contentUrl: "https://www.gov.uk/government/statistics/percentile-points-from-1-to-99-for-total-income-before-and-after-tax",
        attachmentUrl: pointsFile.url ?? "",
        attachmentFilename: pointsFile.filename ?? "",
        releaseDate: pointsContent.public_updated_at ?? null,
      },
      shares: {
        contentUrl: "https://www.gov.uk/government/statistics/shares-of-total-income-before-and-after-tax-and-income-tax-for-percentile-groups",
        attachmentUrl: sharesFile.url ?? "",
        attachmentFilename: sharesFile.filename ?? "",
        releaseDate: sharesContent.public_updated_at ?? null,
      },
    },
  );
}

describe("HMRC income percentiles", () => {
  const data = load();

  it("reads Table 3.1a outturn points and Table 2.4 projection breakpoints", () => {
    expect(data.points.latestYear).toBe("2023-24");
    const outturn = data.points.years.find((row) => row.year === "2023-24");
    expect(outturn?.points[49]).toBe(29700);
    expect(outturn?.points[89]).toBe(67400);
    expect(outturn?.points[94]).toBe(93600);
    expect(outturn?.points[98]).toBe(207000);
    expect(data.points.years.find((row) => row.year === "2008-09")?.points.every((value) => value == null)).toBe(true);
    expect(data.shares.latestYear).toBe("2026-27");
    const latest = data.shares.years.find((row) => row.year === "2026-27");
    expect(latest?.projected).toBe(true);
    expect(latest?.breakpoints.top50).toBe(32100);
    expect(latest?.breakpoints.top10).toBe(72500);
    expect(latest?.breakpoints.top5).toBe(101000);
    expect(latest?.breakpoints.top1).toBe(230000);
    expect(latest?.taxShares.top10).toBe(58.4);
    expect(latest?.taxShares.top1).toBe(26.6);
    expect(data.shares.years.find((row) => row.year === "2023-24")?.projected).toBe(false);
    expect(data.shares.years.find((row) => row.year === "2024-25")?.projected).toBe(true);
  });
});

describe("percentile lookup", () => {
  const data = load();
  const points = data.points.years.find((row) => row.year === "2023-24")!.points;
  const latest = data.shares.years.find((row) => row.year === "2026-27")!;

  it("parses a typed income and rejects blanks", () => {
    expect(parseIncomeInput("£50,000")).toBe(50000);
    expect(parseIncomeInput("")).toBeNull();
    expect(parseIncomeInput("abc")).toBeNull();
  });

  it("returns an exact percentile on a published point and interpolates between points", () => {
    expect(placeOnPercentiles(29700, points)).toMatchObject({ percentile: 50, exact: true });
    const between = placeOnPercentiles(30000, points);
    expect(between.exact).toBe(false);
    expect(between.percentile).toBeGreaterThan(50);
    expect(between.percentile).toBeLessThan(51);
    expect(placeOnPercentiles(1000, points).belowFirst).toBe(true);
    expect(placeOnPercentiles(300000, points).atOrAboveLast).toBe(true);
  });

  it("places an income in the tightest Table 2.4 group", () => {
    expect(groupForIncome(32100, latest.breakpoints)).toBe("top50");
    expect(groupForIncome(72500, latest.breakpoints)).toBe("top10");
    expect(groupForIncome(101000, latest.breakpoints)).toBe("top5");
    expect(groupForIncome(230000, latest.breakpoints)).toBe("top1");
    expect(groupForIncome(25000, latest.breakpoints)).toBe("bottom50");
    expect(groupForIncome(20000, latest.breakpoints)).toBe("bottom25");
  });
});
