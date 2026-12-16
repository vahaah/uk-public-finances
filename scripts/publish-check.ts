import { spawnSync } from "node:child_process";

import { publishCheck } from "../lib/releases";

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("npx", ["tsx", "scripts/build-snapshots.ts"]);
run("git", ["diff", "--exit-code", "--", "fixtures/snapshots"]);
if (publishCheck() !== 0) process.exit(1);
if (process.env.PUBLISH_CHECK_E2E === "1") {
  run("npx", ["playwright", "test", "--project=1280", "--project=390"]);
}
