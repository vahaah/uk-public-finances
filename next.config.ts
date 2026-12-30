import type { NextConfig } from "next";
import { execSync } from "node:child_process";
import { withSentryConfig } from "@sentry/nextjs/config";
import { withWorkflow } from "workflow/next";
import {
  PLAUSIBLE_EVENT_PATH,
  PLAUSIBLE_SCRIPT_PATH,
  PLAUSIBLE_UPSTREAM_EVENT,
  PLAUSIBLE_UPSTREAM_SCRIPT,
} from "./lib/plausible";
import { securityHeaders } from "./lib/security-headers";

/** Date of the commit being built, for sitemap lastmod on pages whose content only changes with code. */
function commitDate(): string {
  try {
    return execSync("git log -1 --format=%cI", { encoding: "utf8" }).trim();
  } catch {
    return new Date().toISOString();
  }
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    BUILD_COMMIT_DATE: commitDate(),
    NEXT_PUBLIC_SENTRY_DSN: process.env.SENTRY_DSN ?? "",
  },
  serverExternalPackages: ["exceljs"],
  allowedDevOrigins: ["127.0.0.1"],
  devIndicators: false,
  outputFileTracingIncludes: {
    "*": ["./fixtures/snapshots/**/*"],
  },
  // First-party Plausible proxy. Script and event requests stay on this origin,
  // so CSP script-src / connect-src 'self' covers analytics.
  async rewrites() {
    return [
      { source: PLAUSIBLE_SCRIPT_PATH, destination: PLAUSIBLE_UPSTREAM_SCRIPT },
      { source: PLAUSIBLE_EVENT_PATH, destination: PLAUSIBLE_UPSTREAM_EVENT },
    ];
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders() }];
  },
};

const config = withWorkflow(nextConfig);

export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(config, {
      silent: true,
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
    })
  : config;
