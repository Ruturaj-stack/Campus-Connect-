import { buildAreaStats, type AreaStatEntry } from "./trust-score";

type CacheEntry = { at: number; stats: AreaStatEntry[] };

const TTL_MS = 5 * 60 * 1000;
let cache: CacheEntry | null = null;
let cacheKey = "";

/** Build/cache area median stats from an already-fetched listing list. No new access path. */
export function getAreaStats(
  listings: Array<{ location?: string | null; type?: string | null; rent?: number | null }>,
): AreaStatEntry[] {
  const key = `${listings.length}:${listings[0]?.location ?? ""}:${listings[0]?.rent ?? ""}:${listings[listings.length - 1]?.location ?? ""}:${listings[listings.length - 1]?.rent ?? ""}`;
  const now = Date.now();
  if (cache && cacheKey === key && now - cache.at < TTL_MS) return cache.stats;
  const stats = buildAreaStats(listings);
  cache = { at: now, stats };
  cacheKey = key;
  return stats;
}
