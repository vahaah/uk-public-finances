"use client";

import type { ReactNode } from "react";

import { trackEvent, type PlausibleEvent } from "@/lib/plausible-events";

/** A file link tall enough to tap, which records a Plausible goal when the script is loaded. */
export function DownloadLink({ href, event, children }: { href: string; event: Extract<PlausibleEvent, "CSV download" | "ICS subscribe">; children: ReactNode }) {
  return (
    <a href={href} className="inline-flex min-h-11 items-center underline decoration-neutral-400 underline-offset-4" onClick={() => trackEvent(event)}>
      {children}
    </a>
  );
}
