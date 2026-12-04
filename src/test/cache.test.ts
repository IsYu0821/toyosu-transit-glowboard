import { afterEach, describe, expect, it, vi } from "vitest";

import { createCache, getCached } from "../lib/cache";

interface Deferred {
  resolve: ((value: number) => void) | null;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getCached", () => {
  it("serves fresh values without calling the loader again", async () => {
    vi.spyOn(Date, "now").mockReturnValue(1000);
    const cache = createCache<number>();
    let calls = 0;

    const load = () => {
      calls += 1;
      return Promise.resolve(calls);
    };
    const first = await getCached(cache, "key", 100, 1000, load);
    const second = await getCached(cache, "key", 100, 1000, load);

    expect(first.value).toBe(1);
    expect(second.value).toBe(1);
    expect(calls).toBe(1);
  });

  it("falls back to a stale value when the loader fails", async () => {
    let now = 1000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const cache = createCache<number>();

    await getCached(cache, "key", 100, 1000, () => Promise.resolve(7));
    now = 2000;
    const stale = await getCached(cache, "key", 100, 1000, () =>
      Promise.reject(new Error("upstream down")),
    );

    expect(stale.value).toBe(7);
    expect(stale.stale).toBe(true);
  });

  it("de-duplicates concurrent loader calls", async () => {
    const cache = createCache<number>();
    const box: Deferred = { resolve: null };
    let calls = 0;
    const loader = () => {
      calls += 1;
      return new Promise<number>((resolve) => {
        box.resolve = resolve;
      });
    };

    const first = getCached(cache, "key", 100, 1000, loader);
    const second = getCached(cache, "key", 100, 1000, loader);
    if (box.resolve === null) {
      throw new Error("loader was not started");
    }
    box.resolve(42);
    const [a, b] = await Promise.all([first, second]);

    expect(a.value).toBe(42);
    expect(b.value).toBe(42);
    expect(calls).toBe(1);
  });
});
