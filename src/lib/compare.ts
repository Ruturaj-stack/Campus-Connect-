const KEY = "campusconnect-compare";
const LIMIT = 3;
const EVENT = "campusconnect:compare";

// useSyncExternalStore requires a cached snapshot: returning a fresh array on
// every read would trigger an infinite re-render loop. We cache by raw string.
let cachedRaw: string | null | undefined;
let cached: string[] = [];

function read(): string[] {
  if (typeof window === "undefined") return cached;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  if (!raw) {
    cached = [];
    return cached;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    cached = Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string").slice(0, LIMIT)
      : [];
  } catch {
    cached = [];
  }
  return cached;
}

function write(ids: string[]) {
  const next = ids.slice(0, LIMIT);
  cached = next;
  cachedRaw = JSON.stringify(next);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, cachedRaw);
  } catch {
    // Ignore storage failures; compare still works for this tab in memory.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function getCompareIds(): string[] {
  return read();
}

export function isComparing(id: string): boolean {
  return read().includes(id);
}

export function toggleCompare(id: string): { ids: string[]; added: boolean; full: boolean } {
  const current = read();
  if (current.includes(id)) {
    const next = current.filter((entry) => entry !== id);
    write(next);
    return { ids: next, added: false, full: false };
  }
  if (current.length >= LIMIT) {
    return { ids: current, added: false, full: true };
  }
  const next = [...current, id];
  write(next);
  return { ids: next, added: true, full: false };
}

export function removeCompare(id: string) {
  write(read().filter((entry) => entry !== id));
}

export function clearCompare() {
  write([]);
}

export function subscribeCompare(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export const COMPARE_LIMIT = LIMIT;
