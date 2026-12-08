export type RecentlyViewedItem = {
  id: string;
  name: string;
  rent: number;
  location: string;
  type: string;
  image: string;
  viewedAt: number;
};

const KEY = "campusconnect-recently-viewed";
const LIMIT = 8;
const EVENT = "campusconnect:recently-viewed";

// useSyncExternalStore needs a stable snapshot reference. Cache both by raw
// localStorage value so repeated reads return the same array instance.
let cachedRaw: string | null | undefined;
let cached: RecentlyViewedItem[] = [];
let cachedSorted: RecentlyViewedItem[] = [];

function parse(raw: string): RecentlyViewedItem[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item): item is RecentlyViewedItem => {
      if (typeof item !== "object" || item === null) return false;
      const candidate = item as Record<string, unknown>;
      return (
        typeof candidate["id"] === "string" &&
        typeof candidate["name"] === "string" &&
        typeof candidate["rent"] === "number" &&
        typeof candidate["location"] === "string" &&
        typeof candidate["type"] === "string"
      );
    })
    .slice(0, LIMIT);
}

function read(): RecentlyViewedItem[] {
  if (typeof window === "undefined") return cached;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    cached = raw ? parse(raw) : [];
  } catch {
    cached = [];
  }
  cachedSorted = [...cached].sort((a, b) => b.viewedAt - a.viewedAt);
  return cached;
}

function write(items: RecentlyViewedItem[]) {
  const next = items.slice(0, LIMIT);
  cached = next;
  cachedRaw = JSON.stringify(next);
  cachedSorted = [...next].sort((a, b) => b.viewedAt - a.viewedAt);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, cachedRaw);
  } catch {
    // Storage may be full or blocked; browsing should never break because of it.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function getRecentlyViewed(): RecentlyViewedItem[] {
  read();
  return cachedSorted;
}

export function trackRecentlyViewed(item: Omit<RecentlyViewedItem, "viewedAt">) {
  const existing = read().filter((entry) => entry.id !== item.id);
  write([{ ...item, viewedAt: Date.now() }, ...existing].slice(0, LIMIT));
}

export function clearRecentlyViewed() {
  write([]);
}

export function subscribeRecentlyViewed(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}
