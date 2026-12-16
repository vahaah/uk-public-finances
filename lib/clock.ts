export type Slot = "release" | "daily" | "ons-followup" | "hmrc" | "afternoon";

export type LondonParts = {
  hour: number;
  minute: number;
  date: string;
};

export type SlotRun = { londonDate: string; slot: Slot; window?: string };

export type SlotDecision =
  | { run: true; londonDate: string; reason: string; window: string }
  | { run: false; reason: string };

type Window = { hour: number; minute: number };

/** Each slot accepts 20 minutes after its London time. Follow-ups cover a late ONS bulletin, the HMRC receipts morning, and an afternoon OBR release. */
const TARGETS: Record<Slot, { windows: Window[]; windowMinutes: number }> = {
  release: { windows: [{ hour: 7, minute: 5 }], windowMinutes: 20 },
  daily: { windows: [{ hour: 7, minute: 30 }], windowMinutes: 20 },
  "ons-followup": {
    windows: [
      { hour: 9, minute: 30 },
      { hour: 12, minute: 30 },
    ],
    windowMinutes: 20,
  },
  hmrc: {
    windows: [
      { hour: 9, minute: 30 },
      { hour: 12, minute: 30 },
    ],
    windowMinutes: 20,
  },
  afternoon: {
    windows: [
      { hour: 14, minute: 0 },
      { hour: 16, minute: 30 },
    ],
    windowMinutes: 20,
  },
};

export function londonParts(now = new Date()): LondonParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const hour = Number(read("hour"));
  const minute = Number(read("minute"));
  return { hour, minute, date: `${read("year")}-${read("month")}-${read("day")}` };
}

/**
 * Cron is UTC, so each slot is scheduled at both possible UTC hours.
 * Accept a window after the London target, and run at most once per London date, slot and window.
 * A skip always carries a reason.
 */
export function evaluateSlot(input: {
  slot: Slot;
  now?: Date;
  lastRun?: SlotRun | null;
  windowMinutes?: number;
}): SlotDecision {
  const now = input.now ?? new Date();
  const clock = londonParts(now);
  const target = TARGETS[input.slot];
  const windowMinutes = input.windowMinutes ?? target.windowMinutes;
  const current = clock.hour * 60 + clock.minute;
  const active = target.windows.find((window) => {
    const start = window.hour * 60 + window.minute;
    return current >= start && current < start + windowMinutes;
  });
  const labels = target.windows.map((window) => stamp(window)).join(" or ");
  if (!active) {
    return {
      run: false,
      reason: `London time ${pad(clock.hour)}:${pad(clock.minute)} on ${clock.date} is outside the ${labels} window of ${windowMinutes} minutes for ${input.slot}.`,
    };
  }
  const window = stamp(active);
  const only = target.windows.length === 1 ? target.windows[0] : undefined;
  const lastWindow = input.lastRun?.window ?? (only ? stamp(only) : undefined);
  if (input.lastRun?.londonDate === clock.date && input.lastRun.slot === input.slot && lastWindow === window) {
    return {
      run: false,
      reason: `Already ran ${input.slot} for ${clock.date}.`,
    };
  }
  return {
    run: true,
    londonDate: clock.date,
    window,
    reason: `London time is inside the ${window} window for ${input.slot} on ${clock.date}.`,
  };
}

function stamp(window: Window): string {
  return `${pad(window.hour)}:${pad(window.minute)}`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
