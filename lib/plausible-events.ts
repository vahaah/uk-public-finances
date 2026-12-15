/** Custom Plausible goals. The production script is loaded in the root layout; elsewhere this is a no-op. */
export const PLAUSIBLE_EVENTS = ["Cite", "Share", "PNG download", "CSV download", "ICS subscribe"] as const;

export type PlausibleEvent = (typeof PLAUSIBLE_EVENTS)[number];

type PlausibleFn = (event: string) => void;

export function trackEvent(name: PlausibleEvent): void {
  if (typeof window === "undefined") return;
  const plausible = (window as Window & { plausible?: PlausibleFn }).plausible;
  plausible?.(name);
}
