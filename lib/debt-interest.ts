/** Days in a `YYYY-MM` period. Used to turn a monthly total into a per-day figure. */
export function daysInMonth(period: string): number | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  if (!match?.[1] || !match[2]) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).getUTCDate();
}

/** £ million a day. Null when the month is not a real period. */
export function perDayMillions(millions: number, period: string): number | null {
  const days = daysInMonth(period);
  if (!days) return null;
  return millions / days;
}

export function shareOfReceipts(interestMillions: number, receiptsMillions: number | null): number | null {
  if (receiptsMillions == null || receiptsMillions === 0) return null;
  return (interestMillions / receiptsMillions) * 100;
}
