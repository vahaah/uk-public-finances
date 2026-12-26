# Source updates

Pages render `fixtures/snapshots` or the latest Blob object that still validates. A workflow downloads a publisher file, parses it, and writes a new snapshot only when zod accepts it and the content hash differs from the Blob copy. The same hash skips the write. A failed parse keeps the last good snapshot and records the error on `health/{source}.json`. A successful write calls `revalidatePath` for the pages that show that source, then pings IndexNow with those URLs.

`fixtures/releases.json` is append-only. Each row is a release id, the source, the publish date, and the sha256 of the parsed data. `npm run publish-check` rebuilds the snapshots from `fixtures/raw`, fails if those files drift, checks the schema and the hash, and refuses a change to a release id that already exists on the pull request's base branch. A new publication is a new row.

## When the checks run

Times are Europe/London. Vercel cron is UTC, so each slot is scheduled at both candidate hours. `evaluateSlot` accepts 20 minutes and runs once per London date, slot and window.

| Slot | When | What starts |
| --- | --- | --- |
| `release` | 07:05 on the 18th–23rd | ONS public sector finances |
| `ons-followup` | 09:30 and 12:30 on the 18th–23rd | ONS public sector finances, if the 07:05 file was not up yet |
| `hmrc` | 09:30 and 12:30 on the 19th–25th | HMRC tax receipts |
| `afternoon` | 14:00 and 16:30 every day | OBR databank and the OBR workbooks uploaded to Blob |
| `daily` | 07:30 every day | Every source |

`?force=1` skips the window. The bearer token is `CRON_SECRET`, compared with `timingSafeEqual`.

## How each source is recognised

| Source | Detection | Release id |
| --- | --- | --- |
| ONS public sector finances | Time-series JSON for J5II, JW2O, KX5Q, JW2T, KSE6, HF6X, CPOA, NMFX, JNYX, JNYY. `description.releaseDate` on J5II is the publication. | `ons-psf@` that date |
| ONS prices | Time-series JSON for MNF2, L8GG, BKTL, D7BT, L522, CHAW. The release date is the oldest of those. CRXX and UKPOP are optional. | `ons-prices@` that date |
| HMRC receipts | GOV.UK Content API for `/government/statistics/hmrc-tax-and-nics-receipts-for-the-uk`. The spreadsheet is the ODS attachment whose name matches the receipts table. `public_updated_at` is the publication. | `hmrc-receipts@` that timestamp |
| HMRC income tax | The income-tax statistics collection. The publication whose path starts `income-tax-liabilities-statistics-`. Tables 2.1 and 2.4. | `hmrc-income-tax@` `public_updated_at` |
| HMRC income percentiles | The Content API pages for Table 3.1a and Table 2.4. Each spreadsheet URL comes from that page. | Composite id from both `public_updated_at` values and the content hash |
| HM Treasury tax rates | Content API HTML for Budget 2026 Annex A, OOTLAR, and the HMRC notes on savings and property rates, unused-pension Inheritance Tax, Self Assessment deadlines, the Trading Allowance, Business Asset Disposal Relief, Founders' Relief and the Pension Tax Allowance. A publication path is followed to its HTML child. | `hmt-tax-rates@` the Annex A date |
| HM Treasury PESA | GOV.UK search for the national statistics whose path starts `public-expenditure-statistical-analyses-`. Chapter 4 sheet `4_2` and chapter 6 sheet `6_1`. The attachment URL comes from the Content API. The snapshot also holds the GDP deflators, the independent-forecast comparison and DfE funding per pupil, each with its own publication date. | `pesa@` the PESA date, plus `deflators@`, `forecasts@` and `dfe@`, plus the content hash. The envelope date stays the PESA publication. |
| DMO gilts | `GetSalesData` on dmo.gov.uk. `LastUpdated` is the publication. | `dmo-gilts@` that timestamp |
| Bank of England | IADB CSV for `IUDBEDR` and `IUDMNPY`. The release date is the latest observation date. | `boe-yields@` that date |
| OBR databank | The public-finances workbook linked from obr.uk/data. A Cloudflare challenge falls back to `manual/obr-public-finances.xlsx` in Blob. Until a file validates, the source stays pending and is not critical. | `obr-databank@` the release date, or the content hash when there is none |
| OBR forecasts and EFO charts | Workbooks uploaded under `manual/obr/`. Sheet titles are matched, not chart numbers. The afternoon slot picks up a file uploaded the same day. | `budgets-obr@` the content hash while no single release date is set |
| GOV.UK fiscal events | Search API for HM Treasury national statistics, then the Content API `first_published_at` for each seeded path. | `budgets-events@` the content hash |
| Ofgem price cap | Annex 9 workbook. The published date on the annex, otherwise the latest cap period. | `ofgem-cap@` that date |

GOV.UK attachment hosts are not hard-coded. The search or collection picks the publication. The Content API then supplies the file URL, and that URL is stored on the snapshot.

## IndexNow

A production server calls `submitIndexNowOnBoot` once. That ping uses the sitemap and a Blob marker, and it does not print `INDEXNOW_KEY`. A new snapshot also pings IndexNow from the source workflow.

`.github/workflows/indexnow.yml` is a manual `workflow_dispatch` run. It restores the marker from the last successful run, reads the live sitemap, and submits URLs whose `lastmod` changed. A manual run with "all" submits every sitemap URL. `INDEXNOW_KEY` is a GitHub Actions secret and a Vercel env var. The workflow and the scripts do not print it.
