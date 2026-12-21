import Link from "next/link";

import { DownloadLink } from "@/components/download-link";
import { Breadcrumb, JsonLd, PageIntro, Reviewed, breadcrumbJsonLd } from "@/components/blocks";
import { calendarEntries, nextEntry } from "@/lib/fiscal-calendar";
import { formatDateLong } from "@/lib/format";
import { londonParts } from "@/lib/clock";
import { pageMeta } from "@/lib/meta";
import { PAGE_COPY } from "@/lib/page-copy";
import { loadSeedEvents } from "@/lib/budgets/seed";
import { readSnapshot, takeSnapshot } from "@/lib/store";

export const metadata = pageMeta({
  title: PAGE_COPY.calendar.title,
  description: PAGE_COPY.calendar.description,
  path: "/calendar",
});

export default async function CalendarPage() {
  const ons = takeSnapshot("ons-psf", (await readSnapshot("ons-psf")).snapshot);
  const nextRelease = ons?.data.series.j5ii?.nextRelease || ons?.nextRelease || null;
  const entries = calendarEntries(loadSeedEvents(), nextRelease);
  const today = londonParts().date;
  const upcoming = nextEntry(entries, today);
  const recent = [...entries].reverse().find((entry) => entry.date < today);
  const answer = upcoming
    ? `The next date on this list is ${upcoming.title} on ${formatDateLong(upcoming.date)}.`
    : recent
      ? `No later Budget, Spring Statement, OBR forecast, tax date or ONS public sector finances release is in the loaded list. The latest date is ${recent.title} on ${formatDateLong(recent.date)}.`
      : "No fiscal dates are loaded.";
  return (
    <>
      <JsonLd data={breadcrumbJsonLd("Fiscal calendar", "/calendar")} />
      <Breadcrumb current="Fiscal calendar" />
      <PageIntro
        kicker="Calendar"
        title="When is the next UK Budget?"
        lede={
          <>
            <p>
              {answer} Dates come from the reviewed list of fiscal events, from the next-release field on the ONS public sector finances file, and from confirmed HMRC and HM Treasury tax dates. A date that has not been announced is not shown. The 6 April 2027 tax changes are on{" "}
              <Link className="underline decoration-neutral-500 underline-offset-4" href="/taxes/april-2027">
                April 2027 tax changes
              </Link>
              .
            </p>
            <Reviewed updated={ons?.releaseDate ?? null} reviewed={ons?.retrievedAt ?? null} />
          </>
        }
      />
      <p className="mb-6 text-sm">
        <DownloadLink href="/calendar/uk-fiscal.ics" event="ICS subscribe">
          Subscribe to the calendar (.ics)
        </DownloadLink>
      </p>
      <h2 className="mb-3 text-sm font-medium">Dates</h2>
      <ul className="divide-y divide-neutral-200 border border-neutral-200 text-sm dark:divide-neutral-800 dark:border-neutral-800">
        {entries.map((entry) => (
          <li key={entry.id} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span>
              <time dateTime={entry.date}>{formatDateLong(entry.date)}</time>
              <span className="text-neutral-700 dark:text-neutral-300"> · {entry.detail}</span>
              {entry.sourceHref && entry.sourceLabel ? (
                <>
                  {" · "}
                  <a className="underline decoration-neutral-400 underline-offset-4" href={entry.sourceHref}>
                    {entry.sourceLabel}
                  </a>
                </>
              ) : null}
            </span>
            {entry.href ? (
              <Link className="underline decoration-neutral-400 underline-offset-4" href={entry.href}>
                {entry.title}
              </Link>
            ) : (
              <span>{entry.title}</span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
