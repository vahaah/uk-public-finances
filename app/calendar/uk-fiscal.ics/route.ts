import { calendarEntries, calendarIcs } from "@/lib/fiscal-calendar";
import { loadSeedEvents } from "@/lib/budgets/seed";
import { readSnapshot, takeSnapshot } from "@/lib/store";

export const revalidate = 3600;

export async function GET(): Promise<Response> {
  const ons = takeSnapshot("ons-psf", (await readSnapshot("ons-psf")).snapshot);
  const nextRelease = ons?.data.series.j5ii?.nextRelease || ons?.nextRelease || null;
  const body = calendarIcs(calendarEntries(loadSeedEvents(), nextRelease));
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="uk-fiscal.ics"',
    },
  });
}
