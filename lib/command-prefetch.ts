import type { CommandItem } from "@/lib/command-match";

/** Matches the `/api/command` cache lifetime, so a long-lived tab picks up a new release. */
const TTL_MS = 60_000;

let cached: { expires: number; value: CommandItem[] } | null = null;
let inflight: Promise<CommandItem[] | null> | null = null;

/** Drop the cached index. Tests use this; a failed fetch also clears it. */
export function clearCommandIndexCache(): void {
  cached = null;
  inflight = null;
}

/** Start the search index fetch. In-flight calls share one request. A success is reused for a minute. */
export function prefetchCommandIndex(now = Date.now()): Promise<CommandItem[] | null> {
  if (cached && now < cached.expires) return Promise.resolve(cached.value);
  if (inflight) return inflight;
  const started = now;
  inflight = fetch("/api/command")
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json() as Promise<CommandItem[]>;
    })
    .then((value) => {
      cached = { expires: started + TTL_MS, value };
      return value;
    })
    .catch(() => {
      cached = null;
      return null;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
