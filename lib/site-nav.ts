import { TAX_PAGES, type TaxSlug } from "@/lib/tax-story";

export type NavLink = { href: string; label: string };

export type NavGroup = { id: string; label: string; links: NavLink[] };

export type PrimaryEntry =
  | { kind: "link"; id: string; label: string; href: string }
  | { kind: "menu"; id: string; label: string; links: NavLink[] };

const TAX_LABEL: Record<TaxSlug, string> = {
  "income-tax": "Income tax",
  "national-insurance": "National Insurance",
  vat: "VAT",
  "corporation-tax": "Corporation tax",
  "fuel-duty": "Fuel duty",
  "inheritance-tax": "Inheritance tax",
};

/** Footer columns, and the groups the mobile menu lists in full. */
export function navGroups(featured: NavLink | null): NavGroup[] {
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
        ...TAX_PAGES.map((page) => ({ href: `/taxes/${page.slug}`, label: TAX_LABEL[page.slug] })),
        { href: "/taxpayers", label: "Income taxpayers" },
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
        { href: "/budgets", label: "All budgets" },
        ...(featured ? [featured] : []),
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
      ],
    },
  ];
}

/** Mobile menu and the desktop More menu. Adds the utility pages that sit on the footer meta line. */
export function sheetGroups(featured: NavLink | null): NavGroup[] {
  return navGroups(featured).map((group) =>
    group.id === "reference"
      ? {
          ...group,
          links: [...group.links, { href: "/data-health", label: "Data health" }, { href: "/api", label: "API" }],
        }
      : group,
  );
}

function byId(groups: NavGroup[], id: string): NavGroup {
  const found = groups.find((group) => group.id === id);
  if (!found) throw new Error(`Missing nav group ${id}`);
  return found;
}

/** Desktop bar. Long sections open a panel; the rest are links. */
export function primaryNav(featured: NavLink | null): PrimaryEntry[] {
  const groups = sheetGroups(featured);
  const figures = byId(groups, "figures");
  const link = (href: string): PrimaryEntry => {
    const item = figures.links.find((entry) => entry.href === href);
    if (!item) throw new Error(`Missing primary link ${href}`);
    return { kind: "link", id: href, label: item.label === "Debt and gilts" ? "Debt" : item.label, href };
  };
  const menu = (id: string, label: string, links: NavLink[]): PrimaryEntry => ({ kind: "menu", id, label, links });
  return [
    { kind: "link", id: "overview", label: "Overview", href: "/" },
    menu("tax", "Tax", byId(groups, "tax").links),
    link("/spending"),
    link("/borrowing"),
    menu(
      "debt",
      "Debt",
      figures.links.filter((item) => item.href === "/debt" || item.href.startsWith("/debt/")),
    ),
    menu("forecasts", "Forecasts", byId(groups, "forecasts").links),
    menu("budgets", "Budgets", byId(groups, "budgets").links),
    menu("reference", "More", [
      ...byId(groups, "reference").links,
      ...figures.links.filter((item) => item.href === "/public-sector-finances" || item.href === "/review/2025-26"),
    ]),
  ];
}

export function entryHrefs(entries: readonly PrimaryEntry[]): string[] {
  const hrefs: string[] = [];
  for (const entry of entries) {
    switch (entry.kind) {
      case "link":
        hrefs.push(entry.href);
        break;
      case "menu":
        for (const item of entry.links) hrefs.push(item.href);
        break;
      default: {
        const exhaustive: never = entry;
        return exhaustive;
      }
    }
  }
  return hrefs;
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
