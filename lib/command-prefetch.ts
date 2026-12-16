import type { CommandItem } from "@/lib/command-match";

let pending: Promise<CommandItem[] | null> | null = null;

/** Start the search index fetch. Shared by the header (on intent) and the open palette. */
export function prefetchCommandIndex(): Promise<CommandItem[] | null> {
  pending ??= fetch("/api/command")
    .then((response) => {
      if (!response.ok) throw new Error(String(response.status));
      return response.json() as Promise<CommandItem[]>;
    })
    .catch(() => {
      pending = null;
      return null;
    });
  return pending;
}
