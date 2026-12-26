import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { SOURCE_IDS } from "@/lib/schema";

const WORKFLOW_FILE = "lib/workflows/sources.ts";

describe("workflow sandbox imports", () => {
  it("keeps Node-only store and Sentry modules out of the workflow bundle", () => {
    const source = readFileSync(WORKFLOW_FILE, "utf8");
    expect(source).toContain('"use workflow"');
    expect(source).not.toMatch(/from ["']@\/lib\/store["']/);
    expect(source).not.toMatch(/from ["']@\/lib\/sentry-cron["']/);
    expect(source).not.toMatch(/process\.cwd/);
    for (const imported of importedValues(source)) {
      const file = resolveImport(imported.from);
      const moduleSource = readFileSync(file, "utf8");
      for (const name of imported.names) {
        expect(isStepExport(moduleSource, name), `${imported.from} ${name} must be a workflow step`).toBe(true);
      }
    }
  });

  it("refreshes every source on the daily slot, including tax rates and percentiles", () => {
    const source = readFileSync(WORKFLOW_FILE, "utf8");
    const daily = source.slice(source.indexOf("const DAILY_RUNS"), source.indexOf("export async function dailyRefreshWorkflow"));
    for (const sourceId of SOURCE_IDS) {
      expect(daily).toContain(`sourceId: "${sourceId}"`);
    }
    expect(source).toContain("runTaxRates");
    expect(source).toContain("runIncomePercentiles");
  });
});

function importedValues(source: string): { from: string; names: string[] }[] {
  const found: { from: string; names: string[] }[] = [];
  for (const match of source.matchAll(/import\s+(type\s+)?\{([^}]+)\}\s+from\s+["']([^"']+)["']/g)) {
    if (match[1]) continue;
    const names = (match[2] ?? "")
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => part.replace(/^type\s+/, "").split(/\s+as\s+/)[0] ?? "")
      .filter((name) => name && !name.startsWith("type "));
    found.push({ from: match[3] ?? "", names });
  }
  return found;
}

function resolveImport(specifier: string): string {
  if (!specifier.startsWith("@/")) throw new Error(`Unexpected workflow import ${specifier}`);
  const base = specifier.slice(2);
  for (const candidate of [`${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
    try {
      readFileSync(candidate, "utf8");
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error(`Cannot resolve ${specifier}`);
}

function isStepExport(moduleSource: string, name: string): boolean {
  const pattern = new RegExp(`export async function ${name}\\([\\s\\S]*?\\)\\s*:\\s*[^{]+\\{([\\s\\S]*?)\\n\\}`);
  const match = pattern.exec(moduleSource);
  if (!match) return false;
  return /^\s*"use step";/.test(match[1] ?? "");
}

describe("store fixture root", () => {
  it("does not call process.cwd at module load", () => {
    const source = readFileSync("lib/store.ts", "utf8");
    expect(source).not.toMatch(/^const ROOT = process\.cwd\(\);/m);
    expect(source).toContain("function repoRoot()");
    expect(source).toContain('typeof process.cwd !== "function"');
  });
});
