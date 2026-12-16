import type { Slot } from "@/lib/clock";

export type CronWork = "ons-psf" | "daily" | "hmrc-receipts" | "obr";

const SLOTS: Record<CronWork, readonly Slot[]> = {
  "ons-psf": ["release", "ons-followup"],
  daily: ["daily"],
  "hmrc-receipts": ["hmrc"],
  obr: ["afternoon"],
};

export function cronPlan(
  source: string,
  requested: string | null,
): { work: CronWork; slot: Slot } | { error: string } {
  if (!isWork(source)) return { error: `No cron named ${source}.` };
  const slot = requested ?? defaultSlot(source);
  if (!isSlot(source, slot)) return { error: `${source} does not run the ${slot} slot.` };
  return { work: source, slot };
}

function isWork(source: string): source is CronWork {
  return source === "ons-psf" || source === "daily" || source === "hmrc-receipts" || source === "obr";
}

function isSlot(source: CronWork, slot: string): slot is Slot {
  return (SLOTS[source] as readonly string[]).includes(slot);
}

function defaultSlot(source: CronWork): Slot {
  switch (source) {
    case "ons-psf":
      return "release";
    case "daily":
      return "daily";
    case "hmrc-receipts":
      return "hmrc";
    case "obr":
      return "afternoon";
    default: {
      const neverWork: never = source;
      return neverWork;
    }
  }
}
