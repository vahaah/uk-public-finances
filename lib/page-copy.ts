/** Titles stay within 51 characters so the `| Budget` suffix keeps the title tag at 60. Descriptions stay within 155. */
export const TITLE_TAG_MAX = 60;
export const TITLE_SUFFIX = " | Budget";
export const DESCRIPTION_MAX = 155;

export const PAGE_COPY = {
  home: {
    title: "UK budget breakdown: tax, spending, debt",
    description:
      "UK budget breakdown: where the money comes from and where it goes, plus borrowing and the national debt. From the ONS, HMRC and HM Treasury.",
  },
  borrowing: {
    title: "UK government borrowing",
    description: "UK government borrowing and the budget deficit this month and this financial year, from the ONS. Borrowing adds to the national debt.",
  },
  debt: {
    title: "UK national debt and gilt yields",
    description: "UK national debt in pounds and as a share of GDP, including debt excluding the Bank of England, plus the current budget deficit. From the ONS.",
  },
  receipts: {
    title: "UK tax receipts by tax",
    description: "UK tax receipts by tax: income tax, National Insurance, VAT, corporation tax and the rest. Cash collected by HMRC, by year and by month.",
  },
  spending: {
    title: "UK government spending breakdown",
    description:
      "UK government spending breakdown: each £100 of public spending on services, from HM Treasury. Tax is not earmarked.",
  },
  taxpayers: {
    title: "How many people pay UK income tax?",
    description: "How many people pay income tax in the UK, from HMRC. The latest projection, by tax rate, and the share paid by the top 1%.",
  },
  percentiles: {
    title: "Where do you sit among UK taxpayers?",
    description: "Enter a pre-tax income to see the HMRC percentile among UK income taxpayers, the median, and the top 10%, 5% and 1%.",
  },
  forecasts: {
    title: "OBR budget forecast",
    description:
      "Latest OBR budget forecast and OBR interest rate forecast for UK GDP, inflation, Bank Rate, borrowing and debt.",
  },
  economy: {
    title: "OBR GDP, inflation and Bank Rate",
    description: "The OBR forecast for UK GDP growth, CPI inflation, unemployment and Bank Rate, from the latest Economic and fiscal outlook.",
  },
  debtInterest: {
    title: "How much is UK debt interest?",
    description: "Central government debt interest in pounds, per day, and as a share of receipts. From the ONS.",
  },
  calendar: {
    title: "When is the next UK Budget?",
    description: "Dates of UK Budgets, Spring Statements, OBR forecasts, ONS releases, the Self Assessment deadline and 6 April 2027 tax changes.",
  },
  budgets: {
    title: "How each UK Budget turned out",
    description: "How each UK Budget's borrowing forecast turned out, from the OBR and the ONS, with the fiscal rules in force at the time.",
  },
  rules: {
    title: "UK fiscal rules and headroom",
    description: "UK fiscal rules since 2010, how long each set lasted, and the headroom the OBR forecast left against them.",
  },
  faq: {
    title: "UK borrowing, debt and tax: FAQ",
    description: "Answers on UK government borrowing, the national debt, tax receipts, debt interest and where the figures come from.",
  },
  dataSources: {
    title: "Data sources and licences",
    description: "Publishers, datasets and licences behind every figure: ONS, HMRC, HM Treasury, the Debt Management Office, the Bank of England and the OBR.",
  },
} as const;

export function clampTitle(title: string): string {
  const max = TITLE_TAG_MAX - TITLE_SUFFIX.length;
  if (title.length <= max) return title;
  const cut = title.slice(0, max).trimEnd();
  const space = cut.lastIndexOf(" ");
  return space > 20 ? cut.slice(0, space) : cut;
}

export function clampDescription(description: string): string {
  const flat = description.replace(/\s+/g, " ").trim();
  if (flat.length <= DESCRIPTION_MAX) return flat;
  const cut = flat.slice(0, DESCRIPTION_MAX - 1);
  const space = cut.lastIndexOf(" ");
  const base = (space > 80 ? cut.slice(0, space) : cut).trimEnd();
  return `${base}…`;
}
