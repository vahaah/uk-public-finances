"use client";

import { useEffect } from "react";

/** One bridge for the page. The SDK and the tool registration load after first paint. */
export function AgentBridge() {
  useEffect(() => {
    let unregister = () => {};
    let cancelled = false;
    const start = () => {
      void import("@/lib/agent-mount").then((mod) => {
        if (cancelled) return;
        unregister = mod.mountAgent();
      });
    };
    const idle = typeof requestIdleCallback === "function" ? requestIdleCallback(start) : window.setTimeout(start, 1);
    return () => {
      cancelled = true;
      if (typeof cancelIdleCallback === "function" && typeof idle === "number") cancelIdleCallback(idle);
      else window.clearTimeout(idle as number);
      unregister();
    };
  }, []);
  return null;
}
