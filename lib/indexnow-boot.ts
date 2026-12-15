import { head, put } from "@vercel/blob";

import sitemap from "@/app/sitemap";
import { postIndexNow } from "@/lib/indexnow";

type Marker = { lastmod: Record<string, string> };

/**
 * Submits changed sitemap URLs once each production server starts.
 * `deployment_status` on GitHub has not been firing, so the deploy itself pings IndexNow.
 * A missing key, a build, or a failed ping does not stop the server.
 */
export async function submitIndexNowOnBoot(): Promise<void> {
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (process.env.VERCEL_ENV !== "production" || !process.env.INDEXNOW_KEY) return;
  try {
    const entries = await sitemap();
    const marker = await readMarker();
    const changed = entries.flatMap((entry) => {
      const url = entry.url;
      const lastmod = stamp(entry.lastModified);
      if (!url || !lastmod || marker.lastmod[url] === lastmod) return [];
      return [{ url, lastmod }];
    });
    if (changed.length === 0) return;
    const submitted = await postIndexNow(changed.map((entry) => entry.url));
    if (submitted === 0) return;
    for (const entry of changed) marker.lastmod[entry.url] = entry.lastmod;
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      await put("cron/indexnow.json", JSON.stringify(marker), {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        cacheControlMaxAge: 60,
        contentType: "application/json",
      });
    }
    console.log(`IndexNow submitted ${submitted} urls after deploy`);
  } catch (error) {
    console.error("IndexNow boot ping failed", error instanceof Error ? error.message : "error");
  }
}

function stamp(value: Date | string | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function readMarker(): Promise<Marker> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { lastmod: {} };
  try {
    const blob = await head("cron/indexnow.json");
    const body = (await fetch(blob.url, { cache: "no-store" }).then((response) => response.json())) as Marker;
    return body?.lastmod ? body : { lastmod: {} };
  } catch {
    return { lastmod: {} };
  }
}
