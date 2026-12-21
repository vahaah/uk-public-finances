import type { FiscalEvent } from "@/lib/budgets/events";
import { eventLabel } from "@/lib/budgets/events";

export type CalendarEntry = {
  id: string;
  date: string;
  title: string;
  detail: string;
  href: string | null;
  sourceHref?: string | null;
  sourceLabel?: string | null;
};

/** Confirmed tax dates. Sources are HMRC and HM Treasury, not a fiscal-event registry. */
export const TAX_CALENDAR: CalendarEntry[] = [
  {
    id: "self-assessment-2027-01-31",
    date: "2027-01-31",
    title: "Self Assessment deadline",
    detail: "Online return and payment for 2025-26",
    href: "/taxes/april-2027",
    sourceHref: "https://www.gov.uk/self-assessment-tax-returns/deadlines",
    sourceLabel: "HMRC",
  },
  {
    id: "tax-year-2027-04-06",
    date: "2027-04-06",
    title: "New tax year: April 2027 tax changes",
    detail: "Savings and property rates, Inheritance Tax on unused pensions",
    href: "/taxes/april-2027",
    sourceHref: "https://www.gov.uk/government/publications/budget-2026-overview-of-tax-legislation-and-rates-ootlar/annex-a-rates-and-allowances",
    sourceLabel: "HM Treasury",
  },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "20 November 2026" from an ONS next-release field. Anything else is left out. */
export function parseOnsRelease(label: string | null | undefined): string | null {
  if (!label) return null;
  const match = /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(label.trim());
  if (!match?.[1] || !match[2] || !match[3]) return null;
  const month = MONTHS.indexOf(match[2]);
  if (month < 0) return null;
  return `${match[3]}-${String(month + 1).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

export function calendarEntries(events: FiscalEvent[], onsNextRelease: string | null): CalendarEntry[] {
  const fiscal: CalendarEntry[] = events
    .filter((event) => event.dateStatus === "verified" || event.dateStatus === "discovered")
    .map((event) => ({
      id: event.slug,
      date: event.date,
      title: eventLabel(event),
      detail: event.type === "forecast-only" ? "OBR forecast" : event.type === "statement" ? "Spring Statement or fiscal statement" : "Budget",
      href: `/budgets/${event.slug}`,
    }));
  const onsDate = parseOnsRelease(onsNextRelease);
  const ons: CalendarEntry[] = onsDate
    ? [{ id: `ons-psf-${onsDate}`, date: onsDate, title: "ONS public sector finances", detail: "Monthly release", href: "/borrowing" }]
    : [];
  const seen = new Set<string>();
  return [...fiscal, ...ons, ...TAX_CALENDAR]
    .filter((entry) => {
      const key = `${entry.date}:${entry.title}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((left, right) => left.date.localeCompare(right.date) || left.title.localeCompare(right.title));
}

export function nextEntry(entries: CalendarEntry[], today: string): CalendarEntry | null {
  return entries.find((entry) => entry.date >= today) ?? null;
}

export function calendarIcs(entries: CalendarEntry[], host = "budget.vahaah.com"): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Budget//UK fiscal calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const entry of entries) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ics(entry.id)}@${host}`,
      `DTSTAMP:${stamp(entry.date)}`,
      `DTSTART;VALUE=DATE:${entry.date.replace(/-/g, "")}`,
      `SUMMARY:${ics(entry.title)}`,
      `DESCRIPTION:${ics(entry.detail)}`,
      ...(entry.href ? [`URL:https://budget.vahaah.com${entry.href}`] : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

function ics(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function stamp(isoDate: string): string {
  return `${isoDate.replace(/-/g, "")}T120000Z`;
}
