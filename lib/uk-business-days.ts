import { londonParts } from "@/lib/clock";

/** Bank Rate and gilt yields print on UK trading days. Five business days covers a weekend plus a missed print. */
export const BOE_STALE_AFTER_BUSINESS_DAYS = 5;

export function londonDate(value: string | Date): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = typeof value === "string" ? new Date(value) : value;
  return londonParts(date).date;
}

/** England and Wales bank holidays, including weekend substitutes. */
export function englandAndWalesBankHolidays(year: number): Set<string> {
  const holidays = new Set<string>();
  addObserved(holidays, `${year}-01-01`);
  const easter = easterSunday(year);
  holidays.add(shiftDays(easter, -2));
  holidays.add(shiftDays(easter, 1));
  holidays.add(nthWeekday(year, 5, 1, 1));
  holidays.add(lastWeekday(year, 5, 1));
  holidays.add(lastWeekday(year, 8, 1));
  addChristmas(holidays, year);
  return holidays;
}

export function isUkBusinessDay(isoDate: string): boolean {
  const weekday = weekdayUtc(isoDate);
  if (weekday === 0 || weekday === 6) return false;
  const year = Number(isoDate.slice(0, 4));
  return !englandAndWalesBankHolidays(year).has(isoDate);
}

/** Business days strictly after `from` up to and including `to`. */
export function ukBusinessDaysAfter(from: string, to: string): number {
  if (to <= from) return 0;
  let count = 0;
  let cursor = shiftDays(from, 1);
  while (cursor <= to) {
    if (isUkBusinessDay(cursor)) count += 1;
    cursor = shiftDays(cursor, 1);
  }
  return count;
}

export function boeYieldsAreStale(releaseDate: string, now: Date): boolean {
  return ukBusinessDaysAfter(londonDate(releaseDate), londonDate(now)) > BOE_STALE_AFTER_BUSINESS_DAYS;
}

function addObserved(holidays: Set<string>, isoDate: string): void {
  const weekday = weekdayUtc(isoDate);
  if (weekday === 6) holidays.add(shiftDays(isoDate, 2));
  else if (weekday === 0) holidays.add(shiftDays(isoDate, 1));
  else holidays.add(isoDate);
}

function addChristmas(holidays: Set<string>, year: number): void {
  const christmas = `${year}-12-25`;
  const boxing = `${year}-12-26`;
  const christmasDay = weekdayUtc(christmas);
  if (christmasDay === 6) {
    holidays.add(`${year}-12-27`);
    holidays.add(`${year}-12-28`);
    return;
  }
  if (christmasDay === 0) {
    holidays.add(`${year}-12-27`);
    holidays.add(boxing);
    return;
  }
  holidays.add(christmas);
  const boxingDay = weekdayUtc(boxing);
  if (boxingDay === 6) holidays.add(`${year}-12-28`);
  else if (boxingDay === 0) holidays.add(`${year}-12-27`);
  else holidays.add(boxing);
}

/** Anonymous Gregorian algorithm. Returns YYYY-MM-DD of Easter Sunday. */
function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  const first = `${year}-${pad(month)}-01`;
  const firstWeekday = weekdayUtc(first);
  const delta = (weekday - firstWeekday + 7) % 7;
  return shiftDays(first, delta + (n - 1) * 7);
}

function lastWeekday(year: number, month: number, weekday: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const last = `${year}-${pad(month)}-${pad(lastDay)}`;
  const lastWeekdayValue = weekdayUtc(last);
  const delta = (lastWeekdayValue - weekday + 7) % 7;
  return shiftDays(last, -delta);
}

function weekdayUtc(isoDate: string): number {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, 12)).getUTCDay();
}

function shiftDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, (day ?? 1) + days, 12));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}
