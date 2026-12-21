import { describe, expect, it } from "vitest";

import { TAX_PAGES } from "@/lib/tax-story";
import { currentHref, groupHrefs, siteNav } from "@/lib/site-nav";

const featured = { href: "/budgets/2026-10-budget", label: "Budget 2026" };

describe("site nav", () => {
  const groups = siteNav(featured);
  const hrefs = groupHrefs(groups);

  it("uses one group order for the bar, the sheet and the footer", () => {
    expect(groups.map((group) => group.label)).toEqual(["Figures", "Tax", "Forecasts", "Budgets", "Reference"]);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const page of TAX_PAGES) expect(hrefs).toContain(`/taxes/${page.slug}`);
    expect(hrefs).toContain("/taxes/april-2027");
  });

  it("pins the current Budget first and splits the tax list", () => {
    const budgets = groups.find((group) => group.id === "budgets");
    expect(budgets?.links[0]).toEqual({ href: "/budgets/2026-10-budget", label: "Budget 2026", badge: "Latest" });
    const tax = groups.find((group) => group.id === "tax");
    expect(tax?.links[0]?.label).toBe("Tax and receipts");
    expect(tax?.links[1]).toMatchObject({ label: "Income tax", dividerBefore: true });
    expect(tax?.links.at(-2)).toMatchObject({ label: "Income taxpayers", dividerBefore: true });
    expect(tax?.links.at(-1)).toMatchObject({ label: "Income percentiles" });
  });

  it("marks the longest matching page", () => {
    expect(currentHref("/spending", hrefs)).toBe("/spending");
    expect(currentHref("/", hrefs)).toBe("/");
    expect(currentHref("/taxes/vat", hrefs)).toBe("/taxes/vat");
    expect(currentHref("/taxes/april-2027", hrefs)).toBe("/taxes/april-2027");
    expect(currentHref("/debt/interest", hrefs)).toBe("/debt/interest");
    expect(currentHref("/debt", hrefs)).toBe("/debt");
    expect(currentHref("/forecasts/economy", hrefs)).toBe("/forecasts/economy");
    expect(currentHref("/budgets/rules", hrefs)).toBe("/budgets/rules");
    expect(currentHref("/budgets/2026-10-budget", hrefs)).toBe("/budgets/2026-10-budget");
    expect(currentHref("/budgets/2010-06-emergency-budget", hrefs)).toBe("/budgets");
    expect(currentHref("/methodology", hrefs)).toBe("/methodology");
    expect(currentHref("/taxpayers/percentiles", hrefs)).toBe("/taxpayers/percentiles");
    expect(currentHref("/taxpayers", hrefs)).toBe("/taxpayers");
  });
});
