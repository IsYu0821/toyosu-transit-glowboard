export interface CacheEntry<T> {
  value: T;
  at: number;
}

export interface CacheStore<T> {
  entries: Map<string, CacheEntry<T>>;
  inflight: Map<string, Promise<T>>;
  maxEntries: number;
}

export interface CacheHit<T> {
  value: T;
  fetchedAt: number;
  stale: boolean;
}

export function createCache<T>(maxEntries = 64): CacheStore<T> {
  return {
    entries: new Map(),
    inflight: new Map(),
    maxEntries,
  };
}

function remember<T>(store: CacheStore<T>, key: string, value: T, at: number): void {
  if (!store.entries.has(key) && store.entries.size >= store.maxEntries) {
    const oldest = store.entries.keys().next();
    if (oldest.done !== true && oldest.value !== undefined) {
      store.entries.delete(oldest.value);
    }
  }
  store.entries.set(key, { value, at });
}

/**
 * TTL cache with in-flight de-duplication.
 *
 * A cached value is returned immediately while it is fresh. If the loader fails
 * and a value newer than `staleTtlMs` exists, that value is served instead so a
 * temporary upstream outage does not blank the board.
 * @param store cache store to read and write
 * @param key cache key
 * @param ttlMs fresh lifetime in milliseconds
 * @param staleTtlMs maximum age of a stale value in milliseconds
 * @param load loader used on a cache miss
 * @returns cached value, fetch timestamp and staleness flag
 */
export async function getCached<T>(
  store: CacheStore<T>,
  key: string,
  ttlMs: number,
  staleTtlMs: number,
  load: () => Promise<T>,
): Promise<CacheHit<T>> {
  const entry = store.entries.get(key);
  const now = Date.now();
  if (entry !== undefined && now - entry.at <= ttlMs) {
    return { value: entry.value, fetchedAt: entry.at, stale: false };
  }

  const inflight = store.inflight.get(key);
  if (inflight !== undefined) {
    try {
      const value = await inflight;
      return { value, fetchedAt: store.entries.get(key)?.at ?? now, stale: false };
    } catch (error) {
      if (entry !== undefined && now - entry.at <= staleTtlMs) {
        return { value: entry.value, fetchedAt: entry.at, stale: true };
      }
      throw error;
    }
  }

  const request = load();
  store.inflight.set(key, request);
  try {
    const value = await request;
    const at = Date.now();
    remember(store, key, value, at);
    return { value, fetchedAt: at, stale: false };
  } catch (error) {
    if (entry !== undefined && now - entry.at <= staleTtlMs) {
      return { value: entry.value, fetchedAt: entry.at, stale: true };
    }
    throw error;
  } finally {
    store.inflight.delete(key);
  }
}
