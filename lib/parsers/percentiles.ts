import { parsePublishedNumber } from "@/lib/numbers";
import type { incomePercentilesDataSchema } from "@/lib/schema";
import { readOds, type Grid } from "@/lib/sheets";
import type { z } from "zod";

type IncomePercentilesData = z.infer<typeof incomePercentilesDataSchema>;

const GROUP_KEYS = [
  ["bottom1", "Bottom 1%"],
  ["bottom5", "Bottom 5%"],
  ["bottom10", "Bottom 10%"],
  ["bottom25", "Bottom 25%"],
  ["bottom50", "Bottom 50%"],
  ["top50", "Top 50%"],
  ["top25", "Top 25%"],
  ["top10", "Top 10%"],
  ["top5", "Top 5%"],
  ["top1", "Top 1%"],
] as const;

type GroupKey = (typeof GROUP_KEYS)[number][0];
type GroupValues = Record<GroupKey, number | null>;

export function parseIncomePercentiles(
  pointsBuffer: Buffer,
  sharesBuffer: Buffer,
  source: {
    points: { contentUrl: string; attachmentUrl: string; attachmentFilename: string; releaseDate: string | null };
    shares: { contentUrl: string; attachmentUrl: string; attachmentFilename: string; releaseDate: string | null };
  },
): IncomePercentilesData {
  const points = parsePercentilePoints(pointsBuffer);
  const shares = parsePercentileShares(sharesBuffer);
  const latestOutturn = points.latestYear;
  return {
    points: { ...source.points, ...points },
    shares: {
      ...source.shares,
      latestYear: shares.latestYear,
      years: shares.years.map((row) => ({ ...row, projected: row.year > latestOutturn })),
    },
  };
}

function parsePercentilePoints(buffer: Buffer): Pick<IncomePercentilesData["points"], "latestYear" | "years"> {
  const sheets = readOds(buffer);
  const grid = sheets.Table_3_1a_before_tax;
  if (!grid) throw new Error("Percentile points workbook is missing Table_3_1a_before_tax");
  const headerIndex = grid.findIndex((row) => String(row[0] ?? "").startsWith("Percentile point"));
  if (headerIndex < 0) throw new Error("Table 3.1a header was not found");
  const header = grid[headerIndex] ?? [];
  const years: { year: string; yearLabel: string; points: (number | null)[] }[] = [];
  for (let column = 1; column < header.length; column += 1) {
    const yearLabel = String(header[column] ?? "").replace(/\s*\[note[^\]]*\]/gi, "").trim();
    const year = taxYear(yearLabel);
    if (!year) continue;
    const points: (number | null)[] = [];
    for (let percentile = 1; percentile <= 99; percentile += 1) {
      const row = grid.find((candidate) => String(candidate[0] ?? "").trim() === String(percentile));
      points.push(row ? parsePublishedNumber(row[column] ?? null) : null);
    }
    years.push({ year, yearLabel, points });
  }
  const latest = [...years].reverse().find((row) => row.points.every((value) => value != null));
  if (!latest) throw new Error("Table 3.1a has no complete percentile year");
  return { latestYear: latest.year, years };
}

function parsePercentileShares(buffer: Buffer): {
  latestYear: string;
  years: {
    year: string;
    yearLabel: string;
    breakpoints: GroupValues;
    taxShares: GroupValues;
    totalTaxBillion: number | null;
  }[];
} {
  const sheets = readOds(buffer);
  const quantiles = sheets["2_4_Taxpayer_inc_quantiles"];
  const tax = sheets["2_4_Taxpayer_share_tax"];
  if (!quantiles || !tax) throw new Error("Table 2.4 workbook is missing quantile or tax-share sheets");
  const quantileRows = yearRows(quantiles);
  const taxRows = yearRows(tax);
  if (quantileRows.length === 0) throw new Error("Table 2.4 has no breakpoint rows");
  const years = quantileRows.map((quantile) => {
    const taxRow = taxRows.find((row) => row.year === quantile.year);
    return {
      year: quantile.year,
      yearLabel: quantile.yearLabel,
      breakpoints: quantile.values,
      taxShares: taxRow?.values ?? emptyGroups(),
      totalTaxBillion: taxRow?.total ?? null,
    };
  });
  const latest = [...years].reverse().find((row) => row.breakpoints.top50 != null);
  if (!latest) throw new Error("Table 2.4 has no latest breakpoint year");
  return { latestYear: latest.year, years };
}

function yearRows(grid: Grid): { year: string; yearLabel: string; values: GroupValues; total: number | null }[] {
  const headerIndex = grid.findIndex((row) => String(row[0] ?? "") === "Tax year");
  if (headerIndex < 0) throw new Error("Table 2.4 header was not found");
  const header = (grid[headerIndex] ?? []).map((cell) => String(cell ?? ""));
  const rows = [];
  for (const row of grid.slice(headerIndex + 1)) {
    const yearLabel = String(row[0] ?? "").trim();
    const year = taxYear(yearLabel);
    if (!year) continue;
    const values = emptyGroups();
    for (const [key, prefix] of GROUP_KEYS) {
      const column = header.findIndex((name) => name.startsWith(prefix));
      values[key] = column < 0 ? null : parsePublishedNumber(row[column] ?? null);
    }
    const totalColumn = header.findIndex((name) => /total income tax/i.test(name));
    rows.push({
      year,
      yearLabel,
      values,
      total: totalColumn < 0 ? null : parsePublishedNumber(row[totalColumn] ?? null),
    });
  }
  return rows;
}

function emptyGroups(): GroupValues {
  return {
    bottom1: null,
    bottom5: null,
    bottom10: null,
    bottom25: null,
    bottom50: null,
    top50: null,
    top25: null,
    top10: null,
    top5: null,
    top1: null,
  };
}

function taxYear(label: string): string | null {
  const match = /^(\d{4}) to (\d{4})/.exec(label.trim());
  if (!match) return null;
  return `${match[1]}-${(match[2] ?? "").slice(2)}`;
}
