import { afterEach, describe, expect, it, vi } from "vitest";

import { clearCommandIndexCache, prefetchCommandIndex } from "@/lib/command-prefetch";

const items = [{ kind: "page" as const, label: "Glossary", href: "/glossary", hint: "Section" }];

afterEach(() => {
  clearCommandIndexCache();
  vi.unstubAllGlobals();
});

describe("command index prefetch", () => {
  it("reuses a successful response for a minute, then fetches again", async () => {
    const fetchMock = vi.fn(async () => Response.json(items));
    vi.stubGlobal("fetch", fetchMock);
    const start = 1_000_000;
    await expect(prefetchCommandIndex(start)).resolves.toEqual(items);
    await expect(prefetchCommandIndex(start + 59_000)).resolves.toEqual(items);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await prefetchCommandIndex(start + 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shares one request while the first is in flight, and retries after a failure", async () => {
    let resolveFetch: (response: Response) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const first = prefetchCommandIndex(0);
    const second = prefetchCommandIndex(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveFetch(Response.json(items));
    await expect(first).resolves.toEqual(items);
    await expect(second).resolves.toEqual(items);

    clearCommandIndexCache();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ok: false }, { status: 500 })));
    await expect(prefetchCommandIndex(0)).resolves.toBeNull();
    const retry = vi.fn(async () => Response.json(items));
    vi.stubGlobal("fetch", retry);
    await expect(prefetchCommandIndex(0)).resolves.toEqual(items);
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
