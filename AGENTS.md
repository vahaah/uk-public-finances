# Agents

Budget is a Next.js 16 App Router site at budget.vahaah.com. Pages render snapshot JSON. They do not fetch publishers during a page render. The pipeline is in `lib/workflows`: detect, download, parse, zod, Blob, then `revalidatePath`. See `ARCHITECTURE.md` and `docs/source-updates.md`.

## Data

Official sources only: ONS, HMRC, HM Treasury (including PESA), the Debt Management Office, the Bank of England, the OBR, Ofgem and GOV.UK. Never the IFS. Never the Resolution Foundation. Never a figure that is not in a snapshot. If the snapshot is missing, render the empty state.

Captions state the series, the period and the publisher. They do not praise or blame a government, a chancellor or a party.

- A number on a page comes from `fixtures/snapshots` or Blob.
- Parsers return `null` for blank cells, `"[X]"`, `"[not …]"` and `"-"`. Do not coerce those to zero.
- J5II and JW2T are stored as downloaded. `bulletinSign` is the negation, which matches the ONS bulletin. Do not negate debt, receipts, TME or NMFX.
- GOV.UK attachment URLs are discovered at runtime from the Content and Search APIs. Do not hard-code `assets.publishing.service.gov.uk` in workflow code.
- A zod failure must call `decidePublish` and leave the last good snapshot. Record the error on `health/{source}.json`.
- Workflow steps do the I/O. `"use workflow"` functions only orchestrate steps and call `revalidateDashboard` after a successful write.
- Keep imports at the top of the file.
- Switches on `SourceId` need a `never` default.
- British English in the interface and the docs.

## Design

Tokens live in `app/globals.css`: Geist, black and white, `neutral` for text and borders, `blue` for series, and the `--chart-*` colours. Dark mode is the `dark` class on `html`, driven by `localStorage.theme` or `prefers-color-scheme`.

New controls use `@ui-sdk/react` (Toggle, Toolbar, Collapsible, Accordion, Popover) rather than a one-off button or menu. The accessible name must contain the visible label.

WebMCP tools are `get_latest_figures`, `search_site`, `get_budget_event` and `get_chart_data` in `lib/webmcp.ts`. They return snapshot figures and links. They do not invent a number.

## Home page

`app/page.tsx` stays a server component. Recharts is loaded only through `components/lazy-charts` inside `WhenVisible`. Do not import `recharts`, the command palette, or another client chart into that file. The shared client shell is the header.

## Checks

`npm test` parses the committed raw files and checks the September 2026 bulletin magnitudes. `npm run publish-check` rebuilds snapshots, fails if they drift, checks each snapshot against its schema and `fixtures/releases.json`, and refuses an edit to a release id that already exists on the base branch. CI runs `npm run typecheck` and `npm test` as their own steps, then `npm run publish-check`. `npm run test:e2e` walks every section.

## Cron

`/api/cron/ons-psf?slot=release` runs in a 20-minute window around 07:05 Europe/London on the 18th–23rd, and `slot=ons-followup` runs again at 09:30 and 12:30 those days. `/api/cron/hmrc-receipts?slot=hmrc` runs at 09:30 and 12:30 on the 19th–25th. `/api/cron/obr?slot=afternoon` runs at 14:00 and 16:30 every day. `/api/cron/daily` runs in a 20-minute window around 07:30 Europe/London. Vercel cron is UTC, so both candidate hours are scheduled. `evaluateSlot` returns a reason whenever it skips, and a run is deduped per London date, slot and window. `?force=1` skips the window. The bearer token is compared with `timingSafeEqual`. Overwritten Blob files (`latest.json`, `health/*.json`, `cron/*.json`) use `cacheControlMaxAge: 60`. Pages read them with `next.revalidate` of 60 seconds. The cron route reads its marker with `cache: "no-store"`. A failed check keeps the newest earlier Blob version that still validates, then the fixture. The borrowing sign is explained only on `/methodology`. Derived figures are CC BY 4.0; upstream licences stay on the source.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
