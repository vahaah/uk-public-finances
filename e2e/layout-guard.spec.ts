import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";

/** Pages that render committed snapshots. No live publisher is called. */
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

const VIEWPORTS = [
  { width: 1280, height: 900 },
  { width: 1024, height: 900 },
  { width: 768, height: 900 },
  { width: 390, height: 844 },
  { width: 375, height: 812 },
] as const;

const THEMES = ["dark", "light"] as const;

type Theme = (typeof THEMES)[number];

type LayoutIssue = { kind: string; text: string; detail: string };

function slug(path: string): string {
  if (path === "/") return "home";
  return path.replace(/^\//, "").replace(/[/?=&]/g, "-");
}

async function prepare(page: Page, theme: Theme, width: number, height: number) {
  await page.emulateMedia({ colorScheme: theme });
  await page.addInitScript((stored: string) => {
    localStorage.setItem("theme", stored);
  }, theme);
  await page.setViewportSize({ width, height });
}

async function auditCards(page: Page): Promise<LayoutIssue[]> {
  return page.evaluate(() => {
    const issues: LayoutIssue[] = [];
    const tol = 1;

    function visible(el: Element): boolean {
      if (!(el instanceof HTMLElement)) return false;
      if (el.closest(".sr-only")) return false;
      const closed = el.closest("details:not([open])");
      if (closed && !el.closest("summary")) return false;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0.5 && rect.height > 0.5;
    }

    function isCard(el: Element): el is HTMLElement {
      if (!(el instanceof HTMLElement)) return false;
      const cls = el.className;
      if (typeof cls !== "string") return false;
      return /\bborder\b/.test(cls) && /\bp-[46]\b/.test(cls);
    }

    function inScrollport(node: Element, stop: Element): boolean {
      let cursor: HTMLElement | null = node.parentElement;
      while (cursor && cursor !== stop) {
        const style = getComputedStyle(cursor);
        if (style.overflowX === "auto" || style.overflowX === "scroll") return true;
        cursor = cursor.parentElement;
      }
      return false;
    }

    for (const card of document.querySelectorAll("div, section, article, li")) {
      if (!isCard(card) || !visible(card)) continue;
      const style = getComputedStyle(card);
      const box = card.getBoundingClientRect();
      const left = box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
      const right = box.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
      const walker = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      let node: Node | null = walker.nextNode();
      while (node) {
        const text = node.textContent?.replace(/\s+/g, " ").trim() ?? "";
        const parent = node.parentElement;
        if (text && parent && visible(parent) && !inScrollport(parent, card)) {
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const rect of range.getClientRects()) {
            if (rect.width < 1 || rect.height < 1) continue;
            if (rect.left < left - tol || rect.right > right + tol) {
              issues.push({
                kind: "card-text",
                text: text.slice(0, 90),
                detail: `left ${Math.round(rect.left - left)}px right ${Math.round(rect.right - right)}px`,
              });
              break;
            }
          }
        }
        node = walker.nextNode();
      }
    }

    const seen = new Set<string>();
    return issues.filter((issue) => {
      const key = `${issue.kind}|${issue.text}|${issue.detail}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
}

test.beforeAll(async () => {
  await mkdir("test-results/layout", { recursive: true });
});

/** WhenVisible leaves chart children unmounted until they near the viewport. Walk the page so every slot intersects, without calling scrollIntoView on a slot that is still being replaced. */
async function revealCharts(page: Page) {
  const viewport = page.viewportSize()?.height ?? 800;
  const step = Math.max(240, viewport - 160);
  let guard = 0;
  let covered = 0;
  while (guard < 40) {
    const height = await page.evaluate(() => document.scrollingElement?.scrollHeight ?? 0);
    if (covered >= height) break;
    await page.evaluate((top) => window.scrollTo(0, top), covered);
    covered += step;
    guard += 1;
  }
  await page.evaluate(() => window.scrollTo(0, document.scrollingElement?.scrollHeight ?? 0));
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          [...document.querySelectorAll("[data-chart-slot]")].every((node) => {
            const box = node.getBoundingClientRect();
            if (box.width < 1 || box.height < 1) return true;
            if (node.querySelector(".recharts-surface, svg")) return true;
            return [...node.children].some((child) => !child.hasAttribute("data-chart-slot"));
          }),
        ),
      { timeout: 20_000 },
    )
    .toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
}

for (const theme of THEMES) {
  for (const viewport of VIEWPORTS) {
    for (const path of PAGES) {
      test(`${theme} ${viewport.width} ${path} stays inside the viewport`, async ({ page }) => {
        test.setTimeout(90_000);
        await prepare(page, theme, viewport.width, viewport.height);
        await page.goto(path, { waitUntil: "networkidle" });
        await page.locator("main").first().waitFor({ state: "visible" });
        await revealCharts(page);
        const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
        expect(dark, "theme class").toBe(theme === "dark");
        const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        expect(background).toBe(theme === "dark" ? "rgb(0, 0, 0)" : "rgb(255, 255, 255)");
        await page.screenshot({
          path: `test-results/layout/${theme}-${viewport.width}-${slug(path)}.png`,
          fullPage: true,
        });
        const issues = await auditCards(page);
        expect(issues, issues.map((issue) => `${issue.kind}: ${issue.text} (${issue.detail})`).join("\n")).toEqual([]);
        const scrollWidth = await page.evaluate(() => document.scrollingElement?.scrollWidth ?? 0);
        expect(scrollWidth, `horizontal scroll ${scrollWidth}px`).toBeLessThanOrEqual(viewport.width + 1);
      });
    }
  }
}
