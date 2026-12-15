import type { Cell, Grid } from "@/lib/sheets";

/** Year-by-year central forecast from the latest OBR Economic and fiscal outlook tables. */
export type CentralPoint = { period: string; value: number };
export type BankRatePoint = { period: string; current: number | null; previous: number | null };

export type CentralForecast = {
  /** Vintage of the economy forecast, for example "October 2026". */
  currentLabel: string;
  previousLabel: string | null;
  /** Real GDP growth, per cent, calendar years. Table 2.3, OBR row. */
  gdp: CentralPoint[];
  /** CPI inflation, per cent, calendar years. Table 2.3, OBR row. */
  cpi: CentralPoint[];
  /** LFS unemployment rate, per cent, calendar years. Table 2.3, OBR row. */
  unemployment: CentralPoint[];
  /** Public sector net borrowing, £ billion, financial years. Aggregates table, Net borrowing row. */
  borrowing: CentralPoint[];
  /** Bank Rate, per cent, quarters. Chart "Interest rates", economy-forecast column. */
  bankRate: BankRatePoint[];
};

const round = (value: number) => Number(value.toFixed(3));

const text = (cell: Cell | undefined) => (cell == null ? "" : String(cell).replace(/\s+/g, " ").trim());

function calendarYear(cell: Cell | undefined): string | null {
  if (typeof cell === "number" && Number.isInteger(cell) && cell > 1900 && cell < 2100) return String(cell);
  const raw = text(cell);
  return /^(19|20)\d{2}$/.test(raw) ? raw : null;
}

function fiscalYear(cell: Cell | undefined): string | null {
  const raw = text(cell);
  const match = /^(\d{4})\s*[-/]\s*(\d{2})$/.exec(raw);
  return match?.[1] && match[2] ? `${match[1]}-${match[2]}` : null;
}

function numberCell(cell: Cell | undefined): number | null {
  return typeof cell === "number" && Number.isFinite(cell) ? round(cell) : null;
}

function firstText(row: Cell[]): string {
  const cell = row.find((item) => text(item).length > 0 && text(item) !== "Back to contents");
  return cell == null ? "" : text(cell);
}

/** Table 2.3: OBR rows under GDP growth, CPI inflation and the unemployment rate. */
function parseEconomyTable(grid: Grid): Pick<CentralForecast, "gdp" | "cpi" | "unemployment"> | null {
  const titled = grid.slice(0, 6).some((row) => row.some((cell) => /real gdp, cpi inflation, and the unemployment rate/i.test(text(cell))));
  if (!titled) return null;
  let years: { index: number; period: string }[] = [];
  let section: "gdp" | "cpi" | "unemployment" | null = null;
  const gdp: CentralPoint[] = [];
  const cpi: CentralPoint[] = [];
  const unemployment: CentralPoint[] = [];
  for (const row of grid) {
    const found = row.map((cell, index) => ({ index, period: calendarYear(cell) })).filter((item): item is { index: number; period: string } => item.period != null);
    if (found.length >= 3) years = found;
    const label = firstText(row);
    if (/^GDP growth/i.test(label)) section = "gdp";
    else if (/^CPI inflation/i.test(label)) section = "cpi";
    else if (/^Unemployment rate/i.test(label)) section = "unemployment";
    else if (/^OBR\b/i.test(label) && section && years.length > 0) {
      const points = years.flatMap(({ index, period }) => {
        const value = numberCell(row[index]);
        return value == null ? [] : [{ period, value }];
      });
      if (section === "gdp") gdp.push(...points);
      if (section === "cpi") cpi.push(...points);
      if (section === "unemployment") unemployment.push(...points);
      section = null;
    }
  }
  if (gdp.length === 0 && cpi.length === 0 && unemployment.length === 0) return null;
  return { gdp, cpi, unemployment };
}

/** Chart "Interest rates": the Bank Rate path, not the gilt yield curve beside it. */
function parseBankRate(grid: Grid): { currentLabel: string; previousLabel: string | null; points: BankRatePoint[] } | null {
  const titled = grid.slice(0, 4).some((row) => row.some((cell) => /^Chart [\d.A-Z]+: Interest rates$/i.test(text(cell))));
  if (!titled) return null;
  const headerIndex = grid.findIndex((row) => row.some((cell) => text(cell) === "Bank Rate") && row.some((cell) => /economy forecast/i.test(text(cell))));
  if (headerIndex < 0) return null;
  const header = grid[headerIndex] ?? [];
  const periodCol = header.findIndex((cell) => text(cell) === "Bank Rate");
  const yieldCol = header.findIndex((cell) => /yield curve/i.test(text(cell)));
  const stop = yieldCol < 0 ? header.length : yieldCol;
  const currentCol = header.findIndex((cell, index) => index > periodCol && index < stop && /economy forecast/i.test(text(cell)));
  const previousCol = header.findIndex((cell, index) => index > periodCol && index < stop && index !== currentCol && /^[A-Z][a-z]+ \d{4} forecast$/.test(text(cell)));
  if (periodCol < 0 || currentCol < 0) return null;
  const vintage = (index: number) => /([A-Z][a-z]+ \d{4})/.exec(text(header[index]))?.[1] ?? null;
  const points = grid.slice(headerIndex + 1).flatMap((row) => {
    const period = text(row[periodCol]);
    if (!/^\d{4}Q[1-4]$/.test(period)) return [];
    return [{ period, current: numberCell(row[currentCol]), previous: previousCol < 0 ? null : numberCell(row[previousCol]) }];
  });
  const currentLabel = vintage(currentCol);
  if (!currentLabel || points.length === 0) return null;
  return { currentLabel, previousLabel: previousCol < 0 ? null : vintage(previousCol), points };
}

/** Fiscal aggregates: the "Net borrowing" row, £ billion by financial year. */
function parseNetBorrowing(grid: Grid): CentralPoint[] {
  const titled = grid.slice(0, 4).some((row) => row.some((cell) => /components of net borrowing/i.test(text(cell))));
  if (!titled) return [];
  let years: { index: number; period: string }[] = [];
  for (const row of grid) {
    const found = row.map((cell, index) => ({ index, period: fiscalYear(cell) })).filter((item): item is { index: number; period: string } => item.period != null);
    if (found.length > years.length) years = found;
  }
  const row = grid.find((cells) => /^Net borrowing$/i.test(firstText(cells)));
  if (!row || years.length === 0) return [];
  return years.flatMap(({ index, period }) => {
    const value = numberCell(row[index]);
    return value == null ? [] : [{ period, value }];
  });
}

/**
 * Central economy and borrowing forecasts from an EFO workbook set.
 * Returns null when none of the tables are in the files, so an older chart-only upload still loads.
 */
export function parseCentralForecast(sheets: Record<string, Grid>): CentralForecast | null {
  let gdp: CentralPoint[] = [];
  let cpi: CentralPoint[] = [];
  let unemployment: CentralPoint[] = [];
  let borrowing: CentralPoint[] = [];
  let bankRate: BankRatePoint[] = [];
  let currentLabel: string | null = null;
  let previousLabel: string | null = null;
  for (const grid of Object.values(sheets)) {
    const economy = parseEconomyTable(grid);
    if (economy) {
      gdp = economy.gdp;
      cpi = economy.cpi;
      unemployment = economy.unemployment;
    }
    const rates = parseBankRate(grid);
    if (rates) {
      bankRate = rates.points;
      currentLabel = rates.currentLabel;
      previousLabel = rates.previousLabel;
    }
    const net = parseNetBorrowing(grid);
    if (net.length > 0) borrowing = net;
  }
  if (gdp.length === 0 && cpi.length === 0 && unemployment.length === 0 && borrowing.length === 0 && bankRate.length === 0) return null;
  return {
    currentLabel: currentLabel ?? "Latest",
    previousLabel,
    gdp,
    cpi,
    unemployment,
    borrowing,
    bankRate,
  };
}
