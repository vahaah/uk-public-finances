const SPREADSHEET_TYPES = new Set([
  "application/vnd.oasis.opendocument.spreadsheet",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
]);

export const GOVUK_PATHS = {
  hmrcReceipts: "/government/statistics/hmrc-tax-and-nics-receipts-for-the-uk",
  pesaPrefix: "/government/statistics/public-expenditure-statistical-analyses-",
  incomeTaxCollection: "/government/collections/income-tax-statistics-and-distributions",
  incomeTaxPrefix: "/government/statistics/income-tax-liabilities-statistics-",
  percentilePoints: "/government/statistics/percentile-points-from-1-to-99-for-total-income-before-and-after-tax",
  percentileShares: "/government/statistics/shares-of-total-income-before-and-after-tax-and-income-tax-for-percentile-groups",
  deflatorsCollection: "/government/collections/gdp-deflators-at-market-prices-and-money-gdp",
  independentCollection: "/government/collections/data-forecasts",
  independentPrefix: "/government/statistics/forecasts-for-the-uk-economy-",
  deflatorsPrefix: "/government/statistics/gdp-deflators-at-market-prices-and-money-gdp-",
  annexA: "/government/publications/budget-2026-overview-of-tax-legislation-and-rates-ootlar/annex-a-rates-and-allowances",
  ootlar: "/government/publications/budget-2026-overview-of-tax-legislation-and-rates-ootlar/budget-2026-overview-of-tax-legislation-and-rates-ootlar",
  savingsProperty: "/government/publications/income-tax-changes-to-tax-rates-for-property-and-savings-income/income-tax-changes-to-tax-rates-for-property-and-savings-income",
  pensionsIht: "/government/publications/inheritance-tax-unused-pension-funds-and-death-benefits/inheritance-tax-unused-pension-funds-and-death-benefits",
  pensionsTechnical: "/government/publications/inheritance-tax-on-pensions-technical-note-3",
  selfAssessmentDeadlines: "/self-assessment-tax-returns/deadlines",
  tradingAllowance: "/government/publications/income-tax-increasing-the-trading-allowance",
  badrLimit: "/government/publications/capital-gains-tax-reduction-in-the-business-asset-disposal-relief-lifetime-limit",
  foundersRelief: "/government/publications/capital-gains-tax-introduction-of-a-founder-relief",
  pensionTaxAllowance: "/government/publications/income-tax-reduction-for-eligible-pensioners",
  budget2026: "/government/publications/budget-2026-document",
} as const;

export type GovukAttachment = {
  title?: string;
  url?: string;
  content_type?: string;
  filename?: string;
};

export type GovukContent = {
  title?: string;
  base_path?: string;
  document_type?: string;
  schema_name?: string;
  public_updated_at?: string;
  details?: {
    attachments?: GovukAttachment[];
    body?: string;
    parts?: { slug?: string; title?: string; body?: string }[];
  };
  links?: {
    children?: { base_path?: string; title?: string; schema_name?: string }[];
  };
};

export type GovukSearchHit = {
  title?: string;
  link?: string;
  public_timestamp?: string;
  document_type?: string;
};

export type GovukCollectionDocument = {
  title?: string;
  base_path?: string;
  document_type?: string;
  public_updated_at?: string;
  withdrawn?: boolean;
};

export type GovukCollection = {
  base_path?: string;
  links?: { documents?: GovukCollectionDocument[] };
};

export function isStatisticsPath(link: string): boolean {
  return link.startsWith("/government/statistics/");
}

export function spreadsheetAttachments(content: GovukContent): GovukAttachment[] {
  return (content.details?.attachments ?? []).filter(
    (attachment) => Boolean(attachment.url) && SPREADSHEET_TYPES.has(attachment.content_type ?? ""),
  );
}

export function pickHmrcReceiptsWorkbook(content: GovukContent): GovukAttachment {
  assertBasePath(content, GOVUK_PATHS.hmrcReceipts);
  const match = spreadsheetAttachments(content).find((sheet) => /ns_table/i.test(sheet.filename ?? ""));
  if (!match?.url) throw new Error("HMRC receipts content has no NS_Table spreadsheet");
  return match;
}

export function pickPesaChapters(content: GovukContent): { chapter4: GovukAttachment; chapter6: GovukAttachment } {
  const base = content.base_path ?? "";
  if (!base.startsWith(GOVUK_PATHS.pesaPrefix)) {
    throw new Error(`PESA content path is not a PESA statistics release: ${base}`);
  }
  const sheets = spreadsheetAttachments(content);
  const chapter4 = sheets.find((sheet) => /chapter[_\s-]*4/i.test(`${sheet.filename ?? ""} ${sheet.title ?? ""}`));
  const chapter6 = sheets.find((sheet) => /chapter[_\s-]*6/i.test(`${sheet.filename ?? ""} ${sheet.title ?? ""}`));
  if (!chapter4?.url || !chapter6?.url) {
    throw new Error("PESA content is missing chapter 4 or chapter 6");
  }
  return { chapter4, chapter6 };
}

const LIABILITIES_TITLE = /^Income Tax liabilities statistics:/i;

/** Latest liabilities statistics release on the stable HMRC collection, not a table or an older edition. */
export function pickIncomeTaxPublication(
  documents: GovukCollectionDocument[],
): GovukCollectionDocument & { base_path: string } {
  const matches = documents.filter((document) => {
    const path = document.base_path ?? "";
    if (document.withdrawn) return false;
    if (!path.startsWith(GOVUK_PATHS.incomeTaxPrefix)) return false;
    return LIABILITIES_TITLE.test(document.title ?? "");
  });
  const latest = matches.sort((left, right) => {
    const byDate = (right.public_updated_at ?? "").localeCompare(left.public_updated_at ?? "");
    if (byDate !== 0) return byDate;
    return (right.base_path ?? "").localeCompare(left.base_path ?? "");
  })[0];
  if (!latest?.base_path) {
    throw new Error("Income tax collection has no Income Tax liabilities statistics publication");
  }
  return { ...latest, base_path: latest.base_path };
}

export function pickPercentilePointsWorkbook(content: GovukContent): GovukAttachment {
  assertBasePath(content, GOVUK_PATHS.percentilePoints);
  const match = spreadsheetAttachments(content).find((sheet) => /table[_\s-]*3\.1a/i.test(`${sheet.filename ?? ""} ${sheet.title ?? ""}`));
  if (!match?.url) throw new Error("Percentile points content has no Table 3.1a spreadsheet");
  return match;
}

export function pickPercentileSharesWorkbook(content: GovukContent): GovukAttachment {
  assertBasePath(content, GOVUK_PATHS.percentileShares);
  const match = spreadsheetAttachments(content).find((sheet) => /table[_\s-]*2\.4/i.test(`${sheet.filename ?? ""} ${sheet.title ?? ""}`));
  if (!match?.url) throw new Error("Percentile shares content has no Table 2.4 spreadsheet");
  return match;
}

export function pickIncomeTaxWorkbook(content: GovukContent): GovukAttachment {
  const base = content.base_path ?? "";
  if (!base.startsWith(GOVUK_PATHS.incomeTaxPrefix)) {
    throw new Error(`Income tax content path is not the liabilities release: ${base}`);
  }
  const match = spreadsheetAttachments(content).find((sheet) => /collated/i.test(`${sheet.filename ?? ""} ${sheet.title ?? ""}`));
  if (!match?.url) throw new Error("Income tax content has no collated spreadsheet");
  return match;
}

export function pickSearchHit(hits: GovukSearchHit[], test: (hit: GovukSearchHit) => boolean): GovukSearchHit {
  const hit = hits.find((candidate) => {
    if (!candidate.link || !isStatisticsPath(candidate.link)) return false;
    return test(candidate);
  });
  if (!hit?.link) throw new Error("GOV.UK search returned no official statistics publication");
  return hit;
}

function assertBasePath(content: GovukContent, expected: string): void {
  if (content.base_path !== expected) {
    throw new Error(`Expected GOV.UK content ${expected}, got ${content.base_path ?? "none"}`);
  }
}
