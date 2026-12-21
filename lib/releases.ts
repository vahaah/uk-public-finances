import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

import { sha256, stableStringify } from "@/lib/numbers";
import { SOURCE_IDS, snapshotSchemas, type SourceId } from "@/lib/schema";

const BRANCH_REF = /^[A-Za-z0-9._/-]+$/;

export const releaseRecordSchema = z.object({
  releaseId: z.string().min(1),
  sourceId: z.enum(SOURCE_IDS),
  publishedAt: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

export const releaseManifestSchema = z.object({
  releases: z.array(releaseRecordSchema),
});

export type ReleaseRecord = z.infer<typeof releaseRecordSchema>;

export type ConstituentRelease = { name: string; releaseDate: string | null };

/** A publisher release keeps its id. A source with no release date is identified by its content hash, so a new extract is a new id. */
export function releaseIdFor(sourceId: SourceId, releaseDate: string | null, contentHash: string): string {
  return releaseDate ? `${sourceId}@${releaseDate}` : `${sourceId}@${contentHash}`;
}

/**
 * PESA's envelope date stays the PESA publication. Deflators, independent forecasts and DfE funding
 * are published on their own dates and are inside the same hash, so the id names each of them and
 * the content hash. A refresh of one constituent is a new id. The PESA date is not rewritten.
 */
export function compositeReleaseId(
  sourceId: SourceId,
  anchorDate: string | null,
  constituents: ConstituentRelease[],
  contentHash: string,
): string {
  const parts = constituents.map((part) => `${part.name}@${part.releaseDate ?? "undated"}`);
  return `${sourceId}@${anchorDate ?? "undated"}+${parts.join("+")}#${contentHash}`;
}

export function currentReleases(snapshotDir: string): { releases: ReleaseRecord[]; errors: string[] } {
  const releases: ReleaseRecord[] = [];
  const errors: string[] = [];
  for (const sourceId of SOURCE_IDS) {
    const file = path.join(snapshotDir, `${sourceId}.json`);
    if (!existsSync(file)) continue;
    const parsed = snapshotSchemas[sourceId].safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!parsed.success) {
      errors.push(`${sourceId} schema: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`);
      continue;
    }
    const snapshot = parsed.data;
    const hash = sha256(stableStringify(snapshot.data));
    if (hash !== snapshot.contentHash) errors.push(`${sourceId} contentHash does not match its data`);
    if (snapshot.sourceId !== sourceId) errors.push(`${sourceId} envelope says ${snapshot.sourceId}`);
    releases.push({
      releaseId: identityFor(snapshot),
      sourceId,
      publishedAt: snapshot.releaseDate ?? snapshot.retrievedAt,
      sha256: snapshot.contentHash,
    });
  }
  return { releases, errors };
}

function identityFor(snapshot: { sourceId: SourceId; releaseDate: string | null; contentHash: string; data: unknown }): string {
  switch (snapshot.sourceId) {
    case "pesa": {
      const data = snapshot.data as {
        deflators?: { releaseDate?: string | null };
        independent?: { releaseDate?: string | null };
        perPupil?: { releaseDate?: string | null };
      };
      return compositeReleaseId(
        "pesa",
        snapshot.releaseDate,
        [
          { name: "deflators", releaseDate: data.deflators?.releaseDate ?? null },
          { name: "forecasts", releaseDate: data.independent?.releaseDate ?? null },
          { name: "dfe", releaseDate: data.perPupil?.releaseDate ?? null },
        ],
        snapshot.contentHash,
      );
    }
    case "hmrc-income-percentiles": {
      const data = snapshot.data as {
        points?: { releaseDate?: string | null };
        shares?: { releaseDate?: string | null };
      };
      return compositeReleaseId(
        "hmrc-income-percentiles",
        snapshot.releaseDate,
        [
          { name: "points", releaseDate: data.points?.releaseDate ?? null },
          { name: "shares", releaseDate: data.shares?.releaseDate ?? null },
        ],
        snapshot.contentHash,
      );
    }
    case "ons-psf":
    case "ons-prices":
    case "hmrc-receipts":
    case "dmo-gilts":
    case "boe-yields":
    case "hmrc-income-tax":
    case "hmt-tax-rates":
    case "obr-databank":
    case "budgets-events":
    case "budgets-obr":
    case "ofgem-cap":
      return releaseIdFor(snapshot.sourceId, snapshot.releaseDate, snapshot.contentHash);
    default: {
      const neverSource: never = snapshot.sourceId;
      return neverSource;
    }
  }
}

export function readManifest(file: string): ReleaseRecord[] {
  return releaseManifestSchema.parse(JSON.parse(readFileSync(file, "utf8"))).releases;
}

/** The current snapshot for each source must be listed. An id may not be rewritten. */
export function checkManifest(manifest: ReleaseRecord[], current: ReleaseRecord[], baseline: ReleaseRecord[] | null): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const byId = new Map<string, ReleaseRecord>();
  for (const record of manifest) {
    if (seen.has(record.releaseId)) errors.push(`duplicate release id ${record.releaseId}`);
    seen.add(record.releaseId);
    byId.set(record.releaseId, record);
  }
  for (const record of current) {
    const listed = byId.get(record.releaseId);
    if (!listed) {
      errors.push(`append ${JSON.stringify(record)} to fixtures/releases.json`);
      continue;
    }
    if (listed.sha256 !== record.sha256 || listed.publishedAt !== record.publishedAt || listed.sourceId !== record.sourceId) {
      errors.push(`fixtures/releases.json ${record.releaseId} does not match the snapshot`);
    }
  }
  if (!baseline) return errors;
  for (const previous of baseline) {
    const next = byId.get(previous.releaseId);
    if (!next) {
      errors.push(`release ${previous.releaseId} was removed`);
      continue;
    }
    if (next.sha256 !== previous.sha256 || next.publishedAt !== previous.publishedAt || next.sourceId !== previous.sourceId) {
      errors.push(`release ${previous.releaseId} was edited`);
    }
  }
  return errors;
}

export function baselineManifest(repoRoot: string, env: NodeJS.ProcessEnv = process.env): ReleaseRecord[] | null {
  const refName = env.GITHUB_BASE_REF?.trim() ?? "";
  if (!refName) return null;
  if (!BRANCH_REF.test(refName)) throw new Error(`refusing to fetch baseline ref ${refName}`);
  execFileSync("git", ["fetch", "origin", refName, "--depth=1"], {
    cwd: repoRoot,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const body = gitShow(repoRoot, `origin/${refName}:fixtures/releases.json`);
  if (body === null) return null;
  return releaseManifestSchema.parse(JSON.parse(body)).releases;
}

function gitShow(repoRoot: string, spec: string): string | null {
  try {
    return execFileSync("git", ["show", spec], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    return null;
  }
}

export function publishCheck(repoRoot = process.cwd(), env: NodeJS.ProcessEnv = process.env): number {
  const snapshotDir = path.join(repoRoot, "fixtures", "snapshots");
  const { releases, errors } = currentReleases(snapshotDir);
  const manifest = readManifest(path.join(repoRoot, "fixtures", "releases.json"));
  const baseline = baselineManifest(repoRoot, env);
  const all = [...errors, ...checkManifest(manifest, releases, baseline)];
  if (all.length > 0) {
    for (const error of all) console.error(error);
    return 1;
  }
  console.log(`releases ok (${releases.length} current, ${manifest.length} recorded)`);
  return 0;
}
