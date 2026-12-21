import { expect, test, type Page } from "@playwright/test";

async function openSheet(page: Page) {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Menu" }).click();
  const dialog = page.getByRole("dialog", { name: "Menu" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("dropdowns expand, and only one stays open", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "1280", "the bar is for a wide window");
  await page.goto("/", { waitUntil: "networkidle" });
  const tax = page.getByRole("button", { name: "Tax", exact: true });
  const forecasts = page.getByRole("button", { name: "Forecasts", exact: true });
  await tax.click();
  await expect(tax).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Income tax", exact: true })).toBeVisible();
  await forecasts.click();
  await expect(tax).toHaveAttribute("aria-expanded", "false");
  await expect(forecasts).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Income tax", exact: true })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(forecasts).toHaveAttribute("aria-expanded", "false");
  await expect(forecasts).toBeFocused();
});

test("an outside click and a route change close the open group", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "1280", "the bar is for a wide window");
  await page.goto("/taxes/vat", { waitUntil: "networkidle" });
  const tax = page.getByRole("button", { name: "Tax", exact: true });
  await expect(tax).toHaveAttribute("data-section-current", "true");
  await tax.click();
  const vat = page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "VAT", exact: true });
  await expect(vat).toHaveAttribute("aria-current", "page");
  await expect(vat).toHaveClass(/font-medium/);
  await page.locator("footer").click();
  await expect(tax).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Figures", exact: true }).click();
  await page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Spending", exact: true }).click();
  await expect(page).toHaveURL("/spending");
  await expect(page.getByRole("button", { expanded: true })).toHaveCount(0);
});

test("the latest Budget is first in Budgets", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "1280", "the bar is for a wide window");
  await page.goto("/budgets", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Budgets", exact: true }).click();
  const menu = page.getByRole("navigation", { name: "Primary" });
  await expect(menu.getByRole("link").first()).toContainText("Latest");
});

test("the mobile sheet traps focus, locks scroll, and closes back to Menu", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "390", "the sheet is for a narrow window");
  await page.goto("/", { waitUntil: "networkidle" });
  const dialog = await openSheet(page);
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).toBe("hidden");
  for (let step = 0; step < 6; step += 1) {
    await page.keyboard.press("Tab");
    const inside = await page.evaluate(() => document.activeElement?.closest("[role='dialog']") != null);
    expect(inside).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();

  await openSheet(page);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();

  await openSheet(page);
  await page.getByRole("dialog", { name: "Menu" }).getByRole("link", { name: "Borrowing", exact: true }).click();
  await expect(page).toHaveURL("/borrowing");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("search at 375 is named, and the palette field shows its focus", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "390", "one narrow window is enough");
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/", { waitUntil: "networkidle" });
  const search = page.getByRole("button", { name: "Search", exact: true });
  await expect(search).toBeVisible();
  await expect(search).toHaveAccessibleName("Search");
  await search.click();
  const input = page.getByRole("dialog", { name: "Search Budget" }).getByRole("combobox");
  await expect(input).toBeFocused();
  const border = await input.evaluate((element) => getComputedStyle(element).borderBottomColor);
  expect(border).toBe("rgb(255, 255, 255)");
});

test("the story stepper keeps the current step in view and fades the cut edge", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "390", "the scrolling row is the narrow layout");
  for (const width of [375, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    const story = page.getByRole("navigation", { name: "The UK story" });
    await expect(story.locator("[data-edge='right']")).toBeVisible();
    await expect.poll(() => stepFits(page)).toBe(true);
    await expect(page.getByRole("region", { name: "What is happening in the UK" }).getByText(/1990\u2011/).first()).toBeVisible();
  }
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/budgets", { waitUntil: "networkidle" });
  await expect.poll(() => stepFits(page)).toBe(true);
});

async function stepFits(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const nav = document.querySelector("[aria-label='The UK story']");
    const scroller = nav?.querySelector(".overflow-x-auto");
    const current = [...(nav?.querySelectorAll("[aria-current='step']") ?? [])].find((element) => element.getClientRects().length > 0);
    if (!scroller || !current) return false;
    const view = scroller.getBoundingClientRect();
    const box = current.getBoundingClientRect();
    return box.left >= view.left - 1 && box.right <= view.right + 1 && box.width > 0;
  });
}

test("search stays closed after choosing a page and going back", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search Budget" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Search" })).toBeFocused();
  await page.getByRole("button", { name: "Search" }).click();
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
  for (const name of ["Figures", "Tax", "Forecasts", "Budgets", "Reference"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await take(primary);
    await page.keyboard.press("Escape");
  }
  await take(page.locator("footer"));
  for (const path of ["/taxes/vat", "/taxes/april-2027", "/debt/interest", "/forecasts/economy", "/forecasts/history", "/calendar", "/review/2025-26", "/data-health", "/budgets/rules", "/budgets/2026-10-budget"]) {
    expect(hrefs.has(path), path).toBe(true);
  }
  for (const href of hrefs) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
  }
});
