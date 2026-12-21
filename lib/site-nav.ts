import { TAX_PAGES, type TaxSlug } from "@/lib/tax-story";

/** Desktop bar, mobile sheet and footer all read this. Below it, the header uses the sheet. */
export const NAV_BAR_MIN_PX = 860;

export type NavLink = {
  href: string;
  label: string;
  /** Short mark beside the label, such as Latest. */
  badge?: string;
  dividerBefore?: boolean;
};

export type NavGroup = {
  id: string;
  label: string;
  links: NavLink[];
};

const TAX_LABEL: Record<TaxSlug, string> = {
  "income-tax": "Income tax",
  "national-insurance": "National Insurance",
  vat: "VAT",
  "corporation-tax": "Corporation tax",
  "fuel-duty": "Fuel duty",
  "inheritance-tax": "Inheritance tax",
};

/**
 * One order for the whole site: Figures, Tax, Forecasts, Budgets, Reference.
 * The current Budget is first in Budgets and marked Latest.
 */
export function siteNav(featured: { href: string; label: string } | null): NavGroup[] {
  const taxes = TAX_PAGES.map((page, index) => ({
    href: `/taxes/${page.slug}`,
    label: TAX_LABEL[page.slug],
    dividerBefore: index === 0,
  }));
  return [
    {
      id: "figures",
      label: "Figures",
      links: [
        { href: "/", label: "Overview" },
        { href: "/spending", label: "Spending" },
        { href: "/borrowing", label: "Borrowing" },
        { href: "/debt", label: "Debt and gilts" },
        { href: "/debt/interest", label: "Debt interest" },
        { href: "/public-sector-finances", label: "Public finances" },
        { href: "/review/2025-26", label: "2025-26" },
      ],
    },
    {
      id: "tax",
      label: "Tax",
      links: [
        { href: "/receipts", label: "Tax and receipts" },
        ...taxes,
        { href: "/taxes/april-2027", label: "April 2027 tax changes" },
        { href: "/taxpayers", label: "Income taxpayers", dividerBefore: true },
        { href: "/taxpayers/percentiles", label: "Income percentiles" },
      ],
    },
    {
      id: "forecasts",
      label: "Forecasts",
      links: [
        { href: "/forecasts", label: "Forecasts" },
        { href: "/forecasts/economy", label: "Economy" },
        { href: "/forecasts/history", label: "History" },
      ],
    },
    {
      id: "budgets",
      label: "Budgets",
      links: [
        ...(featured ? [{ href: featured.href, label: featured.label, badge: "Latest" }] : []),
        { href: "/budgets", label: "All budgets" },
        { href: "/budgets/rules", label: "Fiscal rules" },
        { href: "/calendar", label: "Calendar" },
      ],
    },
    {
      id: "reference",
      label: "Reference",
      links: [
        { href: "/faq", label: "FAQ" },
        { href: "/glossary", label: "Glossary" },
        { href: "/methodology", label: "Methodology" },
        { href: "/data-sources", label: "Data sources" },
        { href: "/records", label: "Records" },
        { href: "/old-money", label: "Old money" },
        { href: "/data-health", label: "Data health", dividerBefore: true },
        { href: "/api", label: "API" },
      ],
    },
  ];
}

export function groupHrefs(groups: readonly NavGroup[]): string[] {
  return groups.flatMap((group) => group.links.map((link) => link.href));
}

export function pathOf(href: string): string {
  const path = href.split("#")[0];
  return path && path.length > 0 ? path : "/";
}

export function matchesPath(href: string, pathname: string): boolean {
  const path = pathOf(href);
  if (path === "/") return pathname === "/";
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Longest matching href, so /debt/interest wins over /debt and /budgets/rules wins over /budgets. */
export function currentHref(pathname: string, hrefs: readonly string[]): string | undefined {
  let best: string | undefined;
  for (const href of hrefs) {
    if (!matchesPath(href, pathname)) continue;
    if (!best || pathOf(href).length > pathOf(best).length) best = href;
  }
  return best;
}
