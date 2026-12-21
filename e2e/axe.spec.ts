import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PAGES = [
  "/",
  "/receipts",
  "/spending",
  "/borrowing",
  "/debt",
  "/taxpayers",
  "/taxpayers/percentiles",
  "/forecasts",
  "/budgets",
  "/methodology",
  "/data-sources",
  "/data-health",
  "/glossary",
  "/faq",
  "/calendar",
  "/taxes/april-2027",
] as const;

for (const path of PAGES) {
  test(`${path} meets WCAG AA`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.addInitScript(() => {
      localStorage.setItem("theme", "light");
    });
    await page.goto(path, { waitUntil: "networkidle" });
    await page.locator("main").first().waitFor({ state: "visible" });
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      results.violations,
      results.violations
        .map((violation) => `${violation.id}: ${violation.help} (${violation.nodes.length})`)
        .join("\n"),
    ).toEqual([]);
  });
}
