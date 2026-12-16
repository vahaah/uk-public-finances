import { expect, test, type Page } from "@playwright/test";

async function openMenu(page: Page) {
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
}

test("the current page is marked, and the menu opens and closes from the keyboard", async ({ page }, testInfo) => {
  await page.goto("/spending", { waitUntil: "networkidle" });
  if (testInfo.project.name === "390") {
    await openMenu(page);
    await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Spending", exact: true })).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
    return;
  }
  const primary = page.getByRole("navigation", { name: "Primary" });
  await expect(primary.getByRole("link", { name: "Spending", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Tax", exact: true }).focus();
  await page.keyboard.press("ArrowDown");
  const income = primary.getByRole("link", { name: "Income tax", exact: true });
  await expect(income).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(income).toBeHidden();
  await expect(page.getByRole("button", { name: "Tax", exact: true })).toBeFocused();
});

test("a tax page marks Tax, and back does not reopen a menu", async ({ page }, testInfo) => {
  await page.goto("/taxes/vat", { waitUntil: "networkidle" });
  if (testInfo.project.name === "390") {
    await openMenu(page);
    await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "VAT", exact: true })).toHaveAttribute("aria-current", "page");
    await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Borrowing", exact: true }).click();
  } else {
    const tax = page.getByRole("button", { name: "Tax", exact: true });
    await expect(tax).toHaveAttribute("data-section-current", "true");
    await tax.click();
    await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "VAT", exact: true })).toHaveAttribute("aria-current", "page");
    await page.keyboard.press("Escape");
    await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Borrowing", exact: true }).click();
  }
  await expect(page).toHaveURL("/borrowing");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL("/taxes/vat");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL("/borrowing");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("search opens and closes from the keyboard and stays closed after back", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search Budget" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search" })).toBeFocused();

  await page.getByRole("button", { name: "Search" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("combobox").fill("glossary");
  await dialog.getByRole("option", { name: /^Glossary/ }).click();
  await expect(page).toHaveURL(/\/glossary/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("every header and footer link returns 200", async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== "1280", "one crawl is enough");
  await page.goto("/", { waitUntil: "networkidle" });
  const hrefs = new Set<string>();
  const take = async (root: ReturnType<Page["locator"]>) => {
    const links = root.locator("a[href]");
    const count = await links.count();
    for (let index = 0; index < count; index += 1) {
      const href = await links.nth(index).getAttribute("href");
      if (!href || !href.startsWith("/") || href.startsWith("//")) continue;
      hrefs.add(href.split("#")[0] || "/");
    }
  };
  const primary = page.getByRole("navigation", { name: "Primary" });
  for (const name of ["Tax", "Debt", "Forecasts", "Budgets", "More"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await take(primary);
    await page.keyboard.press("Escape");
  }
  await take(primary);
  await take(page.locator("footer"));
  for (const path of ["/taxes/vat", "/debt/interest", "/forecasts/economy", "/forecasts/history", "/calendar", "/review/2025-26", "/data-health", "/budgets/rules"]) {
    expect(hrefs.has(path), path).toBe(true);
  }
  for (const href of hrefs) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
  }
});
