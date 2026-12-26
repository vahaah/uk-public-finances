import { head, list, put } from "@vercel/blob";
import { revalidatePath } from "next/cache";

import { boeSnapshot, dmoSnapshot } from "@/lib/workflows/builds";
import { protectBuild } from "@/lib/workflows/guard";
import {
  GOVUK_PATHS,
  pickHmrcReceiptsWorkbook,
  pickIncomeTaxPublication,
  pickIncomeTaxWorkbook,
  pickPercentilePointsWorkbook,
  pickPercentileSharesWorkbook,
  pickPesaChapters,
  pickSearchHit,
  spreadsheetAttachments,
  type GovukCollection,
  type GovukContent,
  type GovukSearchHit,
} from "@/lib/govuk";
import { parseHmrcReceipts } from "@/lib/parsers/hmrc";
import { parseIncomeTax } from "@/lib/parsers/taxpayers";
import { parseIncomePercentiles } from "@/lib/parsers/percentiles";
import { parseTaxRates, type TaxRatesPage } from "@/lib/parsers/tax-rates";
import { ONS_FILES, parseOnsRecords } from "@/lib/parsers/ons";
import { parsePriceRecords } from "@/lib/parsers/prices";
import { applyContentDate, discoverEvents, type GovukHit } from "@/lib/budgets/events";
import { loadSeedEvents } from "@/lib/budgets/seed";
import { EFO_BLOB_PREFIX, efoVintages, parseEfoCharts } from "@/lib/budgets/efo";
import { readXlsx } from "@/lib/sheets";
import { HMT_DISTRIBUTIONAL_PREFIX, pickDistributional } from "@/lib/hmt-distributional";
import {
  OBR_BLOB,
  type ForecastVintage,
  parseEvaluationWorkbook,
  parseHeadroomWorkbook,
  parseHistoricalForecasts,
  parseMeasuresWorkbook,
} from "@/lib/budgets/forecasts";
import { parseObrWorkbook } from "@/lib/parsers/obr";
import { parsePesa } from "@/lib/parsers/pesa";
import { parseAnnex9, pickAnnex9 } from "@/lib/parsers/ofgem";
import { eesAllFilesUrl, parseDfePerPupil, parseHmtDeflators, parseIndependentForecasts } from "@/lib/parsers/extras";
import { droppedTooFar, snapshotRows } from "@/lib/quality";
import { pesaDataSchema, priceSeriesSchema, snapshotSchemas, type AnySnapshot, type SnapshotOf, type SourceId } from "@/lib/schema";
import { buildEnvelope, decidePublish, shouldWriteSnapshot } from "@/lib/snapshot";
import { readSnapshot, takeSnapshot } from "@/lib/store";
import { reportHealth } from "@/lib/sentry-cron";
import { indexNowUrls, postIndexNow } from "@/lib/indexnow";
import { latestStory } from "@/lib/story";
import { REVALIDATE_PATHS, USER_AGENT } from "@/lib/site";

const ONS_BASE =
  "https://www.ons.gov.uk/economy/governmentpublicsectorandtaxes/publicsectorfinance/timeseries";

export async function revalidateDashboard(): Promise<void> {
  "use step";
  for (const path of REVALIDATE_PATHS) revalidatePath(path);
  // Event pages and their explained stories read the same snapshots; the sitemap lists the explained page once EFO charts load.
  revalidatePath("/budgets/[slug]", "page");
  revalidatePath("/budgets/[slug]/explained", "page");
  revalidatePath("/sitemap.xml");
}

/** Ping IndexNow for URLs this source changes. A missing key or a rejected ping does not fail the publish. */
/** Runs after a workflow has written its health journal. `ok: false` opens a Sentry issue once the DSN is set. */
export async function reportHealthStep(): Promise<void> {
  "use step";
  await reportHealth();
}

export async function pingIndexNow(sourceId: SourceId): Promise<void> {
  "use step";
  if (!process.env.INDEXNOW_KEY) return;
  try {
    const story = await latestStory();
    const explained = story ? `/budgets/${story.event.slug}/explained` : null;
    const urls = indexNowUrls(sourceId, loadSeedEvents(), explained);
    const submitted = await postIndexNow(urls);
    if (submitted > 0) console.log(`IndexNow submitted ${submitted} urls after ${sourceId}`);
  } catch (error) {
    console.error(`IndexNow ping failed for ${sourceId}`, error);
  }
}

export async function recordValidationFailure(sourceId: SourceId, error: string): Promise<void> {
  "use step";
  await writeHealth(sourceId, error, true);
}

export async function clearValidationFailure(sourceId: SourceId): Promise<void> {
  "use step";
  await writeHealth(sourceId, null, false);
}

export async function recordPending(sourceId: SourceId): Promise<void> {
  "use step";
  await writeJson(
    `health/${sourceId}.json`,
    { validationError: null, usingLastGood: false, pending: true, at: new Date().toISOString() },
    true,
  );
}

export async function publishSnapshot(sourceId: SourceId, snapshot: unknown): Promise<void> {
  "use step";
  const hash =
    snapshot && typeof snapshot === "object" && "contentHash" in snapshot
      ? String((snapshot as { contentHash: string }).contentHash)
      : "snapshot";
  const pathname = `snapshots/${sourceId}/${hash}.json`;
  await writeJson(pathname, snapshot, false);
  await writeJson(`snapshots/${sourceId}/latest.json`, { pathname }, true);
}

export async function runOns(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const probe = await getJson(`${ONS_BASE}/j5ii/pusf/data`);
  const releaseDate = text(probe.description, "releaseDate");
  const records: Record<string, unknown> = { j5ii: probe };
  for (const code of ONS_FILES) {
    if (code === "j5ii") continue;
    records[code] = await getJson(`${ONS_BASE}/${code}/pusf/data`);
  }
  return finish("ons-psf", () =>
    buildEnvelope({
      sourceId: "ons-psf",
      retrievedAt: new Date().toISOString(),
      releaseDate,
      nextRelease: text(probe.description, "nextRelease"),
      sourceUrl: `${ONS_BASE}/j5ii/pusf`,
      data: parseOnsRecords(records as never),
    }),
  );
}

const PRICE_URLS = {
  mnf2: "https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/mnf2/qna/data",
  l8gg: "https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/l8gg/qna/data",
  bktl: "https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/bktl/qna/data",
  d7bt: "https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/d7bt/mm23/data",
  l522: "https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/l522/mm23/data",
  chaw: "https://www.ons.gov.uk/economy/inflationandpriceindices/timeseries/chaw/mm23/data",
  /** Real household disposable income per head, chained volume £, from the UK Economic Accounts. */
  crxx: "https://www.ons.gov.uk/economy/grossdomesticproductgdp/timeseries/crxx/ukea/data",
  /** UK mid-year population estimate. */
  ukpop: "https://www.ons.gov.uk/peoplepopulationandcommunity/populationandmigration/populationestimates/timeseries/ukpop/pop/data",
} as const;

export async function runPrices(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const records: Record<string, unknown> = {};
  const last = takeSnapshot("ons-prices", (await readSnapshot("ons-prices")).snapshot)?.data;
  const optionalErrors: string[] = [];
  for (const [code, url] of Object.entries(PRICE_URLS)) {
    // CRXX and UKPOP only feed story charts; a failed fetch must not block the deflators.
    if (code === "crxx" || code === "ukpop") records[code] = await getJson(url).catch((error: unknown) => (optionalErrors.push(`${code.toUpperCase()}: ${error instanceof Error ? error.message : "fetch failed"}`), undefined));
    else records[code] = await getJson(url);
  }
  const pricesResult = await finish("ons-prices", () => {
    const parsedPrices = parsePriceRecords(records as never);
    // CRXX and UKPOP are optional: an invalid or missing refresh keeps the last published series.
    const optional = (key: "crxx" | "ukpop") => {
      const fresh = priceSeriesSchema.safeParse(parsedPrices[key]);
      if (fresh.success) return fresh.data;
      if (records[key] !== undefined) optionalErrors.push(`${key.toUpperCase()}: ${parsedPrices[key] ? fresh.error.message : "could not be parsed"}`);
      return last?.[key];
    };
    const crxx = optional("crxx");
    const ukpop = optional("ukpop");
    const data = { ...parsedPrices, ...(crxx ? { crxx } : {}), ...(ukpop ? { ukpop } : {}) };
    const releases = [data.mnf2, data.l8gg, data.bktl, data.d7bt, data.l522, data.chaw].map((series) => series.releaseDate);
    const oldest = releases.slice().sort()[0] ?? null;
    return buildEnvelope({
      sourceId: "ons-prices",
      retrievedAt: new Date().toISOString(),
      releaseDate: oldest,
      nextRelease: null,
      sourceUrl: PRICE_URLS.l8gg,
      data,
    });
  });
  return withPartialErrors(pricesResult, optionalErrors);
}

export async function runHmrc(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const content = await getJson(`https://www.gov.uk/api/content${GOVUK_PATHS.hmrcReceipts}`);
  const hit = { link: GOVUK_PATHS.hmrcReceipts };
  const workbook = pickHmrcReceiptsWorkbook(content as GovukContent);
  const bytes = await getBytes(workbook.url ?? "");
  return finish("hmrc-receipts", () =>
    buildEnvelope({
      sourceId: "hmrc-receipts",
      retrievedAt: new Date().toISOString(),
      releaseDate: content.public_updated_at ?? null,
      nextRelease: null,
      sourceUrl: `https://www.gov.uk${hit.link}`,
      data: parseHmrcReceipts(bytes, {
        contentUrl: `https://www.gov.uk${hit.link}`,
        attachmentUrl: workbook.url ?? "",
        attachmentFilename: workbook.filename ?? "",
      }),
    }),
  );
}

export async function runPesa(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const hit = await findContent(
    "Public Expenditure Statistical Analyses",
    { filter_organisations: "hm-treasury" },
    (candidate) =>
      (candidate.link ?? "").startsWith(GOVUK_PATHS.pesaPrefix) &&
      /^Public Expenditure Statistical Analyses 20\d\d$/.test(candidate.title ?? ""),
  );
  const content = await getJson(`https://www.gov.uk/api/content${hit.link}`);
  const chapters = pickPesaChapters(content as GovukContent);
  const releaseDate = content.public_updated_at ?? null;
  const chapter4 = await getBytes(chapters.chapter4.url ?? "");
  const chapter6 = await getBytes(chapters.chapter6.url ?? "");
  // Extras for the real-terms, per-pupil and independent-forecast charts. Each is validated on its
  // own; a failed fetch or an invalid extract keeps the last published value and never blocks PESA.
  const previous = takeSnapshot("pesa", (await readSnapshot("pesa")).snapshot)?.data;
  const shape = pesaDataSchema.shape;
  const extraErrors: string[] = [];
  const deflators = await keepLastGood("HMT GDP deflators", fetchHmtDeflators, shape.deflators, previous?.deflators, extraErrors);
  const perPupil = await keepLastGood("DfE per-pupil funding", fetchDfePerPupil, shape.perPupil, previous?.perPupil, extraErrors);
  const independent = await keepLastGood("HMT independent forecasts", fetchIndependentForecasts, shape.independent, previous?.independent, extraErrors);
  const published = await finish("pesa", () =>
    Promise.resolve(chapter4).then(async () =>
      buildEnvelope({
        sourceId: "pesa",
        retrievedAt: new Date().toISOString(),
        releaseDate,
        nextRelease: null,
        sourceUrl: `https://www.gov.uk${hit.link}`,
        data: { ...(await parsePesa(chapter4, chapter6, `https://www.gov.uk${hit.link}`)), ...(deflators ? { deflators } : {}), ...(perPupil ? { perPupil } : {}), ...(independent ? { independent } : {}) },
      }),
    ),
  );
  return withPartialErrors(published, extraErrors);
}

/** Fetch and validate an optional extra; on any failure fall back to the last published value. */
async function keepLastGood<T>(
  name: string,
  fetcher: () => Promise<unknown>,
  schema: { safeParse: (value: unknown) => { success: boolean; data?: T; error?: { message: string } } },
  last: T | undefined,
  errors: string[],
): Promise<T | undefined> {
  try {
    const parsed = schema.safeParse(await fetcher());
    if (parsed.success && parsed.data !== undefined) return parsed.data;
    errors.push(`${name}: ${parsed.error?.message ?? "invalid extract"}`);
  } catch (error) {
    errors.push(`${name}: ${error instanceof Error ? error.message : "fetch failed"}`);
  }
  return last;
}

/**
 * The core snapshot published, but an optional extra failed and its last good value was kept.
 * The error goes to source health (settle records it) so the stale extra is visible.
 */
function withPartialErrors(result: Record<string, unknown>, errors: string[]): Record<string, unknown> {
  if (errors.length === 0 || result.status === "validation_failed") return result;
  return { ...result, partialError: `Kept last good value for ${errors.join("; ")}` };
}

/** Latest "GDP deflators at market prices, and money GDP" from the HMT collection on GOV.UK. */
async function fetchHmtDeflators() {
  const collection = (await getJson(`https://www.gov.uk/api/content${GOVUK_PATHS.deflatorsCollection}`)) as GovukContent & GovukCollection;
  const latest = (collection.links?.documents ?? [])
    .filter((doc) => !doc.withdrawn && (doc.base_path ?? "").startsWith(GOVUK_PATHS.deflatorsPrefix))
    .sort((a, b) => (b.public_updated_at ?? "").localeCompare(a.public_updated_at ?? ""))[0];
  if (!latest?.base_path) throw new Error("No GDP deflator publication in the collection");
  const content = await getJson(`https://www.gov.uk/api/content${latest.base_path}`);
  const workbook = spreadsheetAttachments(content as GovukContent)[0];
  if (!workbook?.url) throw new Error("GDP deflator publication has no spreadsheet");
  const parsed = await parseHmtDeflators(await getBytes(workbook.url));
  return { ...parsed, url: `https://www.gov.uk${latest.base_path}`, releaseDate: content.public_updated_at ?? null };
}

/** Latest monthly "Forecasts for the UK economy" (HMT comparison of independent forecasts). */
async function fetchIndependentForecasts() {
  const collection = (await getJson(`https://www.gov.uk/api/content${GOVUK_PATHS.independentCollection}`)) as GovukContent & GovukCollection;
  const latest = (collection.links?.documents ?? [])
    .filter((doc) => !doc.withdrawn && /-(january|february|march|april|may|june|july|august|september|october|november|december)-\d{4}$/.test(doc.base_path ?? "") && (doc.base_path ?? "").startsWith(GOVUK_PATHS.independentPrefix))
    .sort((a, b) => (b.public_updated_at ?? "").localeCompare(a.public_updated_at ?? ""))[0];
  if (!latest?.base_path) throw new Error("No monthly comparison of independent forecasts in the collection");
  const content = await getJson(`https://www.gov.uk/api/content${latest.base_path}`);
  const workbook = spreadsheetAttachments(content as GovukContent)[0];
  if (!workbook?.url) throw new Error("Independent forecasts publication has no spreadsheet");
  const years = await parseIndependentForecasts(await getBytes(workbook.url));
  return { title: content.title ?? latest.title ?? "Forecasts for the UK economy", url: `https://www.gov.uk${latest.base_path}`, releaseDate: content.public_updated_at ?? null, years };
}

const DFE_SCHOOL_FUNDING = "https://explore-education-statistics.service.gov.uk/find-statistics/school-funding-statistics";

/** DfE school funding statistics: the latest release's "download all files" zip, national per-pupil table. */
async function fetchDfePerPupil() {
  const zipUrl = eesAllFilesUrl(await getText(DFE_SCHOOL_FUNDING));
  if (!zipUrl) throw new Error("DfE school funding page has no download link");
  const response = await fetch(zipUrl, { headers: { "user-agent": USER_AGENT }, redirect: "follow" });
  if (!response.ok) throw new Error(`${zipUrl} returned ${response.status}`);
  const lastModified = response.headers.get("last-modified");
  const parsed = parseDfePerPupil(new Uint8Array(await response.arrayBuffer()));
  return { ...parsed, url: DFE_SCHOOL_FUNDING, releaseDate: lastModified ? new Date(lastModified).toISOString().slice(0, 10) : null };
}

const OFGEM_LEVELS = "https://www.ofgem.gov.uk/energy-regulation/domestic-and-non-domestic/energy-pricing-rules/energy-price-cap/energy-price-cap-default-tariff-levels";

export async function runOfgem(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const workbookUrl = pickAnnex9(await getText(OFGEM_LEVELS));
  if (!workbookUrl) throw new Error("Ofgem price cap page has no Annex 9 workbook");
  const bytes = await getBytes(workbookUrl);
  return finish("ofgem-cap", async () => {
    const parsed = await parseAnnex9(bytes);
    const latest = parsed.published ?? parsed.periods.at(-1)?.start ?? null;
    return buildEnvelope({
      sourceId: "ofgem-cap",
      retrievedAt: new Date().toISOString(),
      releaseDate: latest,
      nextRelease: null,
      sourceUrl: OFGEM_LEVELS,
      data: { pageUrl: OFGEM_LEVELS, workbookUrl, ...parsed },
    });
  });
}

export async function runIncomeTax(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const collection = (await getJson(
    `https://www.gov.uk/api/content${GOVUK_PATHS.incomeTaxCollection}`,
  )) as GovukContent & GovukCollection;
  const publication = pickIncomeTaxPublication(collection.links?.documents ?? []);
  const content = await getJson(`https://www.gov.uk/api/content${publication.base_path}`);
  const workbook = pickIncomeTaxWorkbook(content as GovukContent);
  const releaseDate = content.public_updated_at ?? null;
  const bytes = await getBytes(workbook.url ?? "");
  return finish("hmrc-income-tax", () =>
    buildEnvelope({
      sourceId: "hmrc-income-tax",
      retrievedAt: new Date().toISOString(),
      releaseDate,
      nextRelease: null,
      sourceUrl: `https://www.gov.uk${publication.base_path}`,
      data: parseIncomeTax(bytes, {
        contentUrl: `https://www.gov.uk${publication.base_path}`,
        attachmentUrl: workbook.url ?? "",
        attachmentFilename: workbook.filename ?? "",
      }),
    }),
  );
}

export async function runIncomePercentiles(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const pointsContent = (await getJson(`https://www.gov.uk/api/content${GOVUK_PATHS.percentilePoints}`)) as GovukContent;
  const sharesContent = (await getJson(`https://www.gov.uk/api/content${GOVUK_PATHS.percentileShares}`)) as GovukContent;
  const pointsWorkbook = pickPercentilePointsWorkbook(pointsContent);
  const sharesWorkbook = pickPercentileSharesWorkbook(sharesContent);
  const pointsBytes = await getBytes(pointsWorkbook.url ?? "");
  const sharesBytes = await getBytes(sharesWorkbook.url ?? "");
  const pointsDate = pointsContent.public_updated_at ?? null;
  const sharesDate = sharesContent.public_updated_at ?? null;
  const releaseDate = laterDate(pointsDate, sharesDate);
  return finish("hmrc-income-percentiles", () =>
    buildEnvelope({
      sourceId: "hmrc-income-percentiles",
      retrievedAt: new Date().toISOString(),
      releaseDate,
      nextRelease: null,
      sourceUrl: `https://www.gov.uk${GOVUK_PATHS.percentilePoints}`,
      data: parseIncomePercentiles(pointsBytes, sharesBytes, {
        points: {
          contentUrl: `https://www.gov.uk${GOVUK_PATHS.percentilePoints}`,
          attachmentUrl: pointsWorkbook.url ?? "",
          attachmentFilename: pointsWorkbook.filename ?? "",
          releaseDate: pointsDate,
        },
        shares: {
          contentUrl: `https://www.gov.uk${GOVUK_PATHS.percentileShares}`,
          attachmentUrl: sharesWorkbook.url ?? "",
          attachmentFilename: sharesWorkbook.filename ?? "",
          releaseDate: sharesDate,
        },
      }),
    }),
  );
}

export async function runTaxRates(_force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const annexA = await fetchGovukHtml(GOVUK_PATHS.annexA);
  const ootlar = await fetchGovukHtml(GOVUK_PATHS.ootlar);
  const savingsProperty = await fetchGovukHtml(GOVUK_PATHS.savingsProperty);
  const pensionsIht = await fetchGovukHtml(GOVUK_PATHS.pensionsIht);
  const pensionsTechnical = await fetchGovukHtml(GOVUK_PATHS.pensionsTechnical);
  const selfAssessment = await fetchGovukHtml(GOVUK_PATHS.selfAssessmentDeadlines);
  const tradingAllowance = await fetchGovukHtml(GOVUK_PATHS.tradingAllowance);
  const badr = await fetchGovukHtml(GOVUK_PATHS.badrLimit);
  const founders = await fetchGovukHtml(GOVUK_PATHS.foundersRelief);
  const pta = await fetchGovukHtml(GOVUK_PATHS.pensionTaxAllowance);
  const budget2026 = await fetchGovukHtml(GOVUK_PATHS.budget2026);
  return finish("hmt-tax-rates", () =>
    buildEnvelope({
      sourceId: "hmt-tax-rates",
      retrievedAt: new Date().toISOString(),
      releaseDate: annexA.public_updated_at ?? null,
      nextRelease: null,
      sourceUrl: `https://www.gov.uk${GOVUK_PATHS.annexA}`,
      data: parseTaxRates({
        annexA,
        ootlar,
        savingsProperty,
        pensionsIht,
        pensionsTechnical,
        selfAssessment,
        tradingAllowance,
        badr,
        founders,
        pta,
        budget2026,
      }),
    }),
  );
}

async function fetchGovukHtml(path: string): Promise<TaxRatesPage> {
  const content = (await getJson(`https://www.gov.uk/api/content${path}`)) as GovukContent;
  const child = (content.links?.children ?? []).find((item) => item.base_path);
  if (content.schema_name === "publication" && child?.base_path) return fetchGovukHtml(child.base_path);
  const body = htmlBody(content);
  if (body) {
    return {
      title: content.title,
      base_path: content.base_path,
      public_updated_at: content.public_updated_at,
      body,
    };
  }
  if (!child?.base_path) throw new Error(`GOV.UK content ${path} has no HTML body`);
  return fetchGovukHtml(child.base_path);
}

function htmlBody(content: GovukContent): string | null {
  if (typeof content.details?.body === "string" && content.details.body.trim()) return content.details.body;
  const parts = content.details?.parts ?? [];
  if (parts.length === 0) return null;
  return parts.map((part) => part.body ?? "").join("\n");
}

function laterDate(left: string | null, right: string | null): string | null {
  if (!left) return right;
  if (!right) return left;
  return new Date(left).getTime() >= new Date(right).getTime() ? left : right;
}

export async function runBoe(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const url =
    "https://www.bankofengland.co.uk/boeapps/database/_iadb-fromshowcolumns.asp?csv.x=yes&SeriesCodes=IUDBEDR,IUDMNPY&UsingCodes=Y&CSVF=TN&Datefrom=01/Jan/2016&Dateto=now";
  const csv = await getText(url);
  const retrievedAt = new Date().toISOString();
  return finish("boe-yields", () => boeSnapshot(csv, retrievedAt));
}

export async function runDmo(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const response = await fetch("https://www.dmo.gov.uk/umbraco/surface/TabularData/GetSalesData", {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`DMO GetSalesData returned ${response.status}`);
  }
  const raw = await response.text();
  const retrievedAt = new Date().toISOString();
  return finish("dmo-gilts", () => dmoSnapshot(raw, retrievedAt));
}

export async function runObr(force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const page = await fetch("https://obr.uk/data/", { headers: { "user-agent": USER_AGENT } });
  const html = await page.text();
  const blocked = page.status === 403 || /just a moment|cloudflare/i.test(html);
  if (!blocked) {
    const link = [...html.matchAll(/href="([^"]+)"/gi)]
      .map((match) => match[1] ?? "")
      .find((href) => /public-finances-databank/i.test(href) && /\.xlsx(?:$|\?)/i.test(href));
    if (link) {
      const url = new URL(link, "https://obr.uk").toString();
      const bytes = await getBytes(url);
      return finish("obr-databank", async () =>
        buildEnvelope({
          sourceId: "obr-databank",
          retrievedAt: new Date().toISOString(),
          releaseDate: null,
          nextRelease: null,
          sourceUrl: url,
          data: await parseObrWorkbook(bytes, "obr"),
        }),
      );
    }
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return { status: "pending", detail: blocked ? "obr-download-blocked" : "obr-link-not-found" };
  }
  try {
    const blob = await readManualObr();
    return finish("obr-databank", async () =>
      buildEnvelope({
        sourceId: "obr-databank",
        retrievedAt: new Date().toISOString(),
        releaseDate: blob.uploadedAt,
        nextRelease: null,
        sourceUrl: "https://obr.uk/data/",
        sourceTitle: "Public finances databank (manual Blob upload)",
        data: await parseObrWorkbook(blob.bytes, "blob-manual"),
      }),
    );
  } catch (error) {
    if (isMissing(error)) {
      return {
        status: "pending",
        detail: blocked ? "obr-download-blocked-no-manual-upload" : "obr-download-failed-no-manual-upload",
      };
    }
    throw error;
  }
}

async function finish(
  sourceId: SourceId,
  build: () => Promise<unknown> | unknown,
): Promise<Record<string, unknown>> {
  try {
    const built = await protectBuild(build, (message) => writeHealth(sourceId, message, true));
    if (!built.ok) return { status: "validation_failed", error: built.error };
    const snapshot = built.value;
    const schema = snapshotSchemas[sourceId];
    const parsed = schema.safeParse(snapshot);
    const decision = decidePublish(
      parsed.success ? { ok: true as const, snapshot: parsed.data } : { ok: false as const, error: parsed.error.message },
    );
    if (decision.action === "keep-last-good") {
      await writeHealth(sourceId, decision.error, true);
      return { status: "validation_failed", error: decision.error };
    }
    return commitSnapshot(decision.snapshot);
  } catch (error) {
    const message = error instanceof Error ? error.message : "parse failed";
    await writeHealth(sourceId, message, true);
    return { status: "validation_failed", error: message };
  }
}

export async function commitSnapshot(snapshot: AnySnapshot): Promise<Record<string, unknown>> {
  "use step";
  const current = await readSnapshot(snapshot.sourceId);
  const sameHash = current.snapshot?.contentHash === snapshot.contentHash;
  if (!shouldWriteSnapshot(current.origin, sameHash)) {
    return { status: "unchanged", releaseDate: snapshot.releaseDate };
  }
  if (current.snapshot && droppedTooFar(snapshotRows(current.snapshot), snapshotRows(snapshot))) {
    const error = `Row count fell by more than 20% for ${snapshot.sourceId}`;
    await writeHealth(snapshot.sourceId, error, true);
    return { status: "validation_failed", error };
  }
  const pathname = `snapshots/${snapshot.sourceId}/${snapshot.contentHash}.json`;
  await writeJson(pathname, snapshot, false);
  await writeJson(`snapshots/${snapshot.sourceId}/latest.json`, { pathname }, true);
  await writeHealth(snapshot.sourceId, null, false);
  return { status: "updated", releaseDate: snapshot.releaseDate };
}

async function findContent(
  query: string,
  filters: Record<string, string>,
  test: (hit: GovukSearchHit) => boolean,
): Promise<GovukSearchHit> {
  const url = new URL("https://www.gov.uk/api/search.json");
  url.searchParams.set("q", query);
  url.searchParams.set("count", "10");
  url.searchParams.set("order", "-public_timestamp");
  url.searchParams.set("filter_content_store_document_type", "national_statistics");
  for (const [key, value] of Object.entries(filters)) url.searchParams.set(key, value);
  const body = await getJson(url.toString());
  const hits = (Array.isArray(body.results) ? body.results : []) as GovukSearchHit[];
  return pickSearchHit(hits, test);
}

async function getJson(url: string): Promise<Record<string, unknown> & GovukContent> {
  const response = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "application/json" } });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as Record<string, unknown> & GovukContent;
}

async function getText(url: string): Promise<string> {
  const response = await fetch(url, { headers: { "user-agent": USER_AGENT } });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

async function getBytes(url: string): Promise<Buffer> {
  const response = await fetch(url, { headers: { "user-agent": USER_AGENT } });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function writeHealth(sourceId: SourceId, validationError: string | null, usingLastGood: boolean): Promise<void> {
  await writeJson(
    `health/${sourceId}.json`,
    { validationError, usingLastGood, at: new Date().toISOString() },
    true,
  );
}

async function writeJson(pathname: string, value: unknown, overwritten: boolean): Promise<void> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  await put(pathname, JSON.stringify(value), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    ...(overwritten ? { cacheControlMaxAge: 60 } : {}),
  });
}

export async function runBudgetsEvents(_force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const seed = loadSeedEvents();
  let hits: GovukHit[] = [];
  try {
    hits = await searchFiscalEvents();
  } catch {
    hits = [];
  }
  const checked = [];
  for (const event of seed) {
    if (!event.govukPath) {
      checked.push(event);
      continue;
    }
    try {
      const content = await getJson(`https://www.gov.uk/api/content${event.govukPath}`);
      const published = (content as { first_published_at?: string }).first_published_at ?? null;
      checked.push(applyContentDate(event, published));
    } catch {
      checked.push(event);
    }
  }
  const events = [...checked, ...discoverEvents(seed, hits)];
  return finish("budgets-events", () =>
    buildEnvelope({
      sourceId: "budgets-events",
      retrievedAt: new Date().toISOString(),
      releaseDate: null,
      nextRelease: null,
      sourceUrl: "https://www.gov.uk/api/search.json",
      data: { events, checkedAt: new Date().toISOString() },
    }),
  );
}

export async function runBudgetsObr(_force: boolean): Promise<Record<string, unknown>> {
  "use step";
  const historical = await readOptionalBlob(OBR_BLOB.historical);
  const current = await readSnapshot("budgets-obr");
  const previous = current.snapshot?.sourceId === "budgets-obr" ? (current.snapshot as SnapshotOf<"budgets-obr">).data : null;
  if (!historical && previous?.historical.loaded) {
    return { status: "unchanged", detail: "Historical forecasts file is not in Blob. Keeping the last load." };
  }
  const measures = await readOptionalBlob(OBR_BLOB.measures);
  const evaluation = await readOptionalBlob(OBR_BLOB.evaluation);
  const headroom = await readOptionalBlob(OBR_BLOB.headroom);
  const efoFiles = await readEfoBlobs();
  const distributionalFiles = await readJsonBlobs(HMT_DISTRIBUTIONAL_PREFIX);
  const picked = pickDistributional(distributionalFiles);
  const result = await finish("budgets-obr", async () => {
    if (picked.errors.length > 0 && !picked.data) throw new Error(`HM Treasury distributional file invalid: ${picked.errors.join("; ")}`);
    const distributional = picked.data ? { file: picked.file, data: picked.data } : (previous?.distributional ?? { file: null, data: null });
    const historicalData = historical
      ? { loaded: true as const, ...(await parseHistoricalForecasts(historical.bytes)) }
      : { loaded: false as const, asOf: null, vintages: [] as ForecastVintage[] };
    const measureEvents = loadSeedEvents().map((event) => ({ name: event.name, date: event.date }));
    const measuresData = measures
      ? { loaded: true as const, ...(await parseMeasuresWorkbook(measures.bytes, measureEvents)) }
      : { loaded: false as const, asOf: null, rows: [] };
    const evaluationData = evaluation
      ? { loaded: true as const, ...(await parseEvaluationWorkbook(evaluation.bytes)) }
      : { loaded: false as const, asOf: null, rows: [] };
    const parsedHeadroom = headroom ? await parseHeadroomWorkbook(headroom.bytes, measureEvents) : { asOf: null, rows: [] };
    const headroomData =
      parsedHeadroom.rows.length > 0
        ? { loaded: true as const, ...parsedHeadroom }
        : { loaded: false as const, asOf: null, rows: [] };
    const efoParsed = efoFiles.length > 0 ? parseEfoCharts(await Promise.all(efoFiles.map((file) => readXlsx(file.bytes, 60)))) : null;
    const efoEvent = efoParsed?.currentLabel ? efoEventDate(efoParsed.currentLabel, loadSeedEvents()) : null;
    const efoData = efoParsed ? { ...efoParsed, eventDate: efoEvent } : null;
    if (efoData?.eventDate) historicalData.vintages.push(...efoVintages(efoData, efoData.eventDate, historicalData.vintages));
    const asOf = [efoData?.eventDate ?? null, historicalData.asOf, measuresData.asOf, evaluationData.asOf, headroomData.asOf].filter((value): value is string => Boolean(value)).sort().at(-1) ?? null;
    return buildEnvelope({
      sourceId: "budgets-obr",
      retrievedAt: new Date().toISOString(),
      releaseDate: asOf,
      nextRelease: null,
      sourceUrl: "https://obr.uk/data/",
      sourceTitle: "OBR files uploaded to Blob",
      data: { efo: { loaded: Boolean(efoData), files: efoFiles.map((file) => file.pathname), data: efoData }, distributional, historical: historicalData, measures: measuresData, evaluation: evaluationData, headroom: headroomData },
    });
  });
  return withPartialErrors(result, picked.errors.map((error) => `HM Treasury distributional file (${error})`));
}

async function searchFiscalEvents(): Promise<GovukHit[]> {
  const url = new URL("https://www.gov.uk/api/search.json");
  url.searchParams.set("q", 'Budget OR "Autumn Statement" OR "Spring Statement" OR "Growth Plan" OR "Spending Review"');
  url.searchParams.set("count", "50");
  url.searchParams.set("order", "-public_timestamp");
  url.searchParams.set("filter_organisations", "hm-treasury");
  const body = await getJson(url.toString());
  return (Array.isArray(body.results) ? body.results : []) as GovukHit[];
}

async function readEfoBlobs(): Promise<{ pathname: string; bytes: Buffer }[]> {
  try {
    const { blobs } = await list({ prefix: EFO_BLOB_PREFIX });
    const files = blobs.filter((blob) => blob.pathname.endsWith(".xlsx"));
    return Promise.all(
      files.map(async (blob) => {
        const response = await fetch(blob.url);
        if (!response.ok) throw new Error(`${blob.pathname} returned ${response.status}`);
        return { pathname: blob.pathname, bytes: Buffer.from(await response.arrayBuffer()) };
      }),
    );
  } catch (error) {
    if (isMissing(error)) return [];
    throw error;
  }
}

/** "October 2026" → the registry event in that month that carries an OBR forecast. */
function efoEventDate(label: string, events: { date: string; obrForecast: string }[]): string | null {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const [month, year] = label.split(" ");
  const prefix = `${year}-${String(months.indexOf(month ?? "") + 1).padStart(2, "0")}`;
  const matches = events.filter((event) => event.date.startsWith(prefix) && event.obrForecast !== "no");
  return matches.length === 1 ? (matches[0]?.date ?? null) : null;
}

async function readJsonBlobs(prefix: string): Promise<{ pathname: string; body: unknown }[]> {
  try {
    const { blobs } = await list({ prefix });
    return Promise.all(
      blobs
        .filter((blob) => blob.pathname.endsWith(".json"))
        .map(async (blob) => {
          const response = await fetch(blob.url);
          if (!response.ok) throw new Error(`${blob.pathname} returned ${response.status}`);
          return { pathname: blob.pathname, body: (await response.json()) as unknown };
        }),
    );
  } catch (error) {
    if (isMissing(error)) return [];
    throw error;
  }
}

async function readOptionalBlob(pathname: string): Promise<{ bytes: Buffer } | null> {
  try {
    const blob = await head(pathname);
    const response = await fetch(blob.url);
    if (!response.ok) throw new Error(`${pathname} returned ${response.status}`);
    return { bytes: Buffer.from(await response.arrayBuffer()) };
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

async function readManualObr(): Promise<{ bytes: Buffer; uploadedAt: string | null }> {
  const blob = await head("manual/obr-public-finances.xlsx");
  const response = await fetch(blob.url);
  if (!response.ok) throw new Error(`Manual OBR workbook returned ${response.status}`);
  return { bytes: Buffer.from(await response.arrayBuffer()), uploadedAt: blob.uploadedAt.toISOString() };
}

function text(record: unknown, key: string): string | null {
  if (!record || typeof record !== "object") return null;
  const value = (record as Record<string, unknown>)[key];
  return typeof value === "string" ? value : null;
}

function isMissing(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /not found|404|does not exist|BlobNotFound/i.test(message);
}
