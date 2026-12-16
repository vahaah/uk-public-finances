import { formatGbpFromMillions, formatPercent } from "@/lib/format";

export type TaxYear = { year: string; total: number; taxes: { name: string; value: number }[] };

export type TaxSlug = "income-tax" | "national-insurance" | "vat" | "corporation-tax" | "fuel-duty" | "inheritance-tax";

export type TaxPage = {
  slug: TaxSlug;
  /** Name as it appears in the HMRC workbook. */
  sourceName: string;
  title: string;
  question: string;
};

export const TAX_PAGES: TaxPage[] = [
  { slug: "income-tax", sourceName: "Income Tax", title: "How much income tax does HMRC collect?", question: "How much income tax does HMRC collect?" },
  { slug: "national-insurance", sourceName: "National Insurance Contributions", title: "How much National Insurance is collected?", question: "How much National Insurance does HMRC collect?" },
  { slug: "vat", sourceName: "Value Added Tax", title: "How much VAT does HMRC collect?", question: "How much VAT does HMRC collect?" },
  { slug: "corporation-tax", sourceName: "Corporation Tax", title: "How much corporation tax does HMRC collect?", question: "How much corporation tax does HMRC collect?" },
  { slug: "fuel-duty", sourceName: "Hydrocarbon Oil (Fuel duties)", title: "How much fuel duty does HMRC collect?", question: "How much fuel duty does HMRC collect?" },
  { slug: "inheritance-tax", sourceName: "Inheritance Tax", title: "How much inheritance tax does HMRC collect?", question: "How much inheritance tax does HMRC collect?" },
];

export type TaxPoint = { year: string; value: number };

export type TaxFacts = {
  page: TaxPage;
  points: TaxPoint[];
  latest: TaxPoint;
  previous: TaxPoint | null;
  share: number;
  change: number | null;
  peak: TaxPoint;
};

export function taxPage(slug: string): TaxPage | null {
  return TAX_PAGES.find((page) => page.slug === slug) ?? null;
}

export function taxFacts(page: TaxPage, history: TaxYear[]): TaxFacts | null {
  const points = history.flatMap((year) => {
    const value = year.taxes.find((tax) => tax.name === page.sourceName)?.value;
    return value == null ? [] : [{ year: year.year, value }];
  });
  const latest = points.at(-1);
  const latestYear = history.at(-1);
  if (!latest || !latestYear || latestYear.total === 0) return null;
  const previous = points.length > 1 ? points[points.length - 2]! : null;
  const peak = points.reduce((best, point) => (point.value > best.value ? point : best), points[0]!);
  return {
    page,
    points,
    latest,
    previous,
    share: (latest.value / latestYear.total) * 100,
    change: previous && previous.value !== 0 ? ((latest.value - previous.value) / previous.value) * 100 : null,
    peak,
  };
}

/** First sentence: the cash HMRC received, the year, and the share of HMRC receipts. */
export function taxLede(facts: TaxFacts): string {
  const amount = formatGbpFromMillions(facts.latest.value);
  const change =
    facts.change == null || facts.previous == null
      ? ""
      : ` That is ${facts.change < 0 ? "down" : "up"} ${formatPercent(Math.abs(facts.change))} on ${facts.previous.year}.`;
  return `HMRC received ${amount} in ${label(facts.page)} in ${facts.latest.year}, ${formatPercent(facts.share)} of the cash it received that year.${change}`;
}

/** A second paragraph that is different for each tax, still only from this series and the HMRC total. */
export function taxAngle(facts: TaxFacts, history: TaxYear[]): string {
  const slug = facts.page.slug;
  switch (slug) {
    case "income-tax": {
      const nics = valueIn(history, facts.latest.year, "National Insurance Contributions");
      const together = nics == null ? "" : ` Income tax and National Insurance together were ${formatGbpFromMillions(facts.latest.value + nics)}.`;
      return `Income tax is the largest HMRC receipt in ${facts.latest.year}. The highest year in this table is ${facts.peak.year}, at ${formatGbpFromMillions(facts.peak.value)}.${together}`;
    }
    case "national-insurance": {
      const income = valueIn(history, facts.latest.year, "Income Tax");
      const against = income == null || income === 0 ? "" : ` It was ${formatPercent((facts.latest.value / income) * 100)} of income tax in the same year.`;
      return `National Insurance is the second largest HMRC receipt in this table.${against} The highest year in the table is ${facts.peak.year}, at ${formatGbpFromMillions(facts.peak.value)}.`;
    }
    case "vat":
      return `VAT is counted when the cash arrives, not when the sale happens. In this table the highest year is ${facts.peak.year}, at ${formatGbpFromMillions(facts.peak.value)}. ${facts.latest.year} is ${facts.latest.year === facts.peak.year ? "that peak." : `${formatGbpFromMillions(facts.peak.value - facts.latest.value)} below it.`}`;
    case "corporation-tax": {
      const levy = valueIn(history, facts.latest.year, "Energy Profits Levy");
      const extra = levy == null ? "" : ` The energy profits levy is published separately and was ${formatGbpFromMillions(levy)} in ${facts.latest.year}. It is not inside this corporation tax line.`;
      return `Corporation tax here is the HMRC cash line of that name.${extra} The highest year in the table is ${facts.peak.year}, at ${formatGbpFromMillions(facts.peak.value)}.`;
    }
    case "fuel-duty": {
      const flat =
        facts.change != null && Math.abs(facts.change) < 2
          ? `Cash receipts barely moved between ${facts.previous?.year} and ${facts.latest.year}.`
          : `Cash receipts moved ${formatPercent(Math.abs(facts.change ?? 0))} between ${facts.previous?.year} and ${facts.latest.year}.`;
      return `${flat} The highest year in this table is ${facts.peak.year}, at ${formatGbpFromMillions(facts.peak.value)}. This series does not include duty rates or the effect of freezing them.`;
    }
    case "inheritance-tax": {
      const first = facts.points[0];
      const fromStart = first && first.value !== 0 ? ` Since ${first.year} the cash line has gone from ${formatGbpFromMillions(first.value)} to ${formatGbpFromMillions(facts.latest.value)}.` : "";
      return `Inheritance tax is ${formatPercent(facts.share)} of HMRC's cash receipts in ${facts.latest.year}.${fromStart}`;
    }
    default: {
      const neverSlug: never = slug;
      return neverSlug;
    }
  }
}

function label(page: TaxPage): string {
  switch (page.slug) {
    case "income-tax":
      return "income tax";
    case "national-insurance":
      return "National Insurance contributions";
    case "vat":
      return "VAT";
    case "corporation-tax":
      return "corporation tax";
    case "fuel-duty":
      return "fuel duty";
    case "inheritance-tax":
      return "inheritance tax";
    default: {
      const neverSlug: never = page.slug;
      return neverSlug;
    }
  }
}

function valueIn(history: TaxYear[], year: string, name: string): number | null {
  return history.find((row) => row.year === year)?.taxes.find((tax) => tax.name === name)?.value ?? null;
}

export function taxBillions(points: TaxPoint[]): { period: string; value: number }[] {
  return points.map((point) => ({ period: point.year, value: Number((point.value / 1000).toFixed(1)) }));
}
