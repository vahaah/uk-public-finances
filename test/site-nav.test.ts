import { describe, expect, it } from "vitest";

import { TAX_PAGES } from "@/lib/tax-story";
import { currentHref, entryHrefs, navGroups, primaryNav, sheetGroups } from "@/lib/site-nav";

const featured = { href: "/budgets/2026-10-budget", label: "Budget 2026" };

describe("site nav", () => {
  const entries = primaryNav(featured);
  const hrefs = entryHrefs(entries);
  const sheet = sheetGroups(featured).flatMap((group) => group.links.map((link) => link.href));

  it("points the desktop bar at the new pages without dropping the sections", () => {
    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/",
        "/receipts",
        "/spending",
        "/borrowing",
        "/debt",
        "/debt/interest",
        "/taxpayers",
        "/forecasts",
        "/forecasts/economy",
        "/forecasts/history",
        "/budgets",
        "/budgets/2026-10-budget",
        "/budgets/rules",
        "/calendar",
        "/review/2025-26",
        "/faq",
        "/data-health",
      ]),
    );
    for (const page of TAX_PAGES) expect(hrefs).toContain(`/taxes/${page.slug}`);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it("keeps the same pages in the footer groups and the mobile menu", () => {
    const footer = navGroups(featured).flatMap((group) => group.links.map((link) => link.href));
    for (const href of footer) expect(sheet).toContain(href);
    expect(sheet).toContain("/api");
    expect(footer).not.toContain("/api");
  });

  it("marks the longest matching page", () => {
    expect(currentHref("/spending", hrefs)).toBe("/spending");
    expect(currentHref("/", hrefs)).toBe("/");
    expect(currentHref("/taxes/vat", hrefs)).toBe("/taxes/vat");
    expect(currentHref("/debt/interest", hrefs)).toBe("/debt/interest");
    expect(currentHref("/debt", hrefs)).toBe("/debt");
    expect(currentHref("/forecasts/economy", hrefs)).toBe("/forecasts/economy");
    expect(currentHref("/budgets/rules", hrefs)).toBe("/budgets/rules");
    expect(currentHref("/budgets/2026-10-budget", hrefs)).toBe("/budgets/2026-10-budget");
    expect(currentHref("/budgets/2010-06-emergency-budget", hrefs)).toBe("/budgets");
    expect(currentHref("/methodology", hrefs)).toBe("/methodology");
  });
});
