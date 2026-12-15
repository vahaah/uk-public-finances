import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { parseEfoCharts } from "@/lib/budgets/efo";
import { parseHeadroomWorkbook } from "@/lib/budgets/forecasts";
import { budgetForecastSentence, economySentence } from "@/lib/headlines";
import { readXlsx } from "@/lib/sheets";

const files = [
  "fixtures/raw/obr/efo/october-2026-aggregates.xlsx",
  "fixtures/raw/obr/efo/october-2026-chapter-2.xlsx",
  "fixtures/raw/obr/efo/october-2026-chapter-7.xlsx",
];

describe("October 2026 OBR central forecast", () => {
  it("reads GDP, CPI, unemployment, Bank Rate and borrowing from the published tables", async () => {
    const books = await Promise.all(files.map((file) => readXlsx(readFileSync(file), 60)));
    const central = parseEfoCharts(books).central;
    expect(central?.currentLabel).toBe("October 2026");
    expect(central?.gdp.find((point) => point.period === "2026")?.value).toBe(1.243);
    expect(central?.cpi.find((point) => point.period === "2026")?.value).toBe(3.113);
    expect(central?.unemployment.find((point) => point.period === "2026")?.value).toBe(4.989);
    expect(central?.borrowing.find((point) => point.period === "2026-27")?.value).toBe(133.196);
    expect(central?.bankRate.find((point) => point.period === "2026Q4")).toMatchObject({ current: 3.865, previous: 3.309 });
    expect(economySentence(central!)).toContain("1.2%");
    expect(economySentence(central!)).toContain("3.1%");
    expect(budgetForecastSentence(central!)).toContain("£133.2bn");
  });

  it("reads Table 7.1 headroom in £ billion", async () => {
    const headroom = await parseHeadroomWorkbook(readFileSync("fixtures/raw/obr/efo/october-2026-chapter-7.xlsx"), [
      { name: "Budget 2025", date: "2025-11-26" },
      { name: "Budget 2026", date: "2026-10-28" },
    ]);
    expect(headroom.rows).toContainEqual({ eventDate: "2026-10-28", rule: "Current budget", headroomBn: 14.5 });
    expect(headroom.rows).toContainEqual({ eventDate: "2025-11-26", rule: "Current budget", headroomBn: 21.7 });
  });
});
