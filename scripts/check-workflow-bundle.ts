import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const roots = [".next", ".workflow-data", "app/.well-known"];

function walk(dir: string, files: string[] = []): string[] {
  let entries: string[] = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const files = roots.flatMap((root) => walk(root));
const workflowBundles = files.filter((file) => {
  if (!/\.(js|mjs|cjs)$/.test(file)) return false;
  const text = readFileSync(file, "utf8");
  return text.includes("dailyRefreshWorkflow") || text.includes("obrRefreshWorkflow") || /lib\/workflows\/sources/.test(file);
});

if (workflowBundles.length === 0) {
  console.error("No workflow bundle found. Run next build first.");
  process.exit(1);
}

const offenders = workflowBundles.filter((file) => readFileSync(file, "utf8").includes("process.cwd"));
if (offenders.length > 0) {
  console.error("Workflow sandbox bundle references process.cwd:");
  for (const file of offenders) console.error(`  ${file}`);
  process.exit(1);
}

console.log(`Workflow sandbox bundles checked: ${workflowBundles.length}`);
