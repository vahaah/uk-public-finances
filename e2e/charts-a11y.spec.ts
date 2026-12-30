import { expect, test, type Page } from "@playwright/test";

const CHART_PAGES = [
  "/",
  "/debt",
  "/receipts",
  "/spending",
  "/borrowing",
  "/forecasts",
  "/budgets",
  "/budgets/2026-10-budget",
  "/taxpayers/percentiles",
] as const;

async function revealCharts(page: Page) {
  const viewport = page.viewportSize()?.height ?? 800;
  const step = Math.max(240, viewport - 160);
  let covered = 0;
  for (let guard = 0; guard < 40; guard += 1) {
    const height = await page.evaluate(() => document.scrollingElement?.scrollHeight ?? 0);
    if (covered >= height) break;
    await page.evaluate((top) => window.scrollTo(0, top), covered);
    covered += step;
    await page.waitForTimeout(50);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
}

test.describe("chart surfaces", () => {
  for (const path of CHART_PAGES) {
    test(`${path} names every focusable Recharts SVG`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      await revealCharts(page);
      const slots = page.locator("[data-chart-slot]");
      if ((await slots.count()) > 0) {
        await expect(page.locator("svg.recharts-surface[tabindex='0']").first()).toBeVisible({ timeout: 15000 });
      }
      const unnamed = await page.evaluate(() =>
        [...document.querySelectorAll<SVGSVGElement>("svg.recharts-surface")].flatMap((svg) => {
          const focusable = svg.getAttribute("tabindex") === "0" || svg.getAttribute("role") === "application";
          if (!focusable) return [];
          const labelledBy = svg.getAttribute("aria-labelledby");
          const labelled = labelledBy
            ? labelledBy
                .split(/\s+/)
                .map((id) => document.getElementById(id)?.textContent?.trim() ?? "")
                .join(" ")
                .trim()
            : "";
          const name = svg.getAttribute("aria-label")?.trim() || labelled || svg.querySelector("title")?.textContent?.trim() || "";
          return name ? [] : [svg.outerHTML.slice(0, 180)];
        }),
      );
      expect(unnamed, unnamed.join("\n")).toEqual([]);
    });
  }
});

test("percentile table is a named keyboard-scrollable region", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/taxpayers/percentiles", { waitUntil: "networkidle" });
  const caption = "Income breakpoints for UK income taxpayers, 1999\u201100 to 2026\u201127, HM Revenue & Customs";
  const region = page.getByRole("region", { name: caption });
  await expect(region).toBeVisible();
  await expect(region).toHaveAttribute("tabindex", "0");
  await expect(page.locator("table caption", { hasText: caption })).toHaveCount(1);
  await expect(page.locator("table").filter({ has: page.locator("caption", { hasText: caption }) }).locator("th[scope='col']").first()).toBeVisible();
});
