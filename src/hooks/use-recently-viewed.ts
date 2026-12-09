import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "campusconnect:recently-viewed";
const MAX_ITEMS = 8;

export type RecentProperty = {
  id: string;
  name: string;
  location: string;
  rent: number;
  image?: string;
  type?: string;
  viewedAt: number;
};

function read(): RecentProperty[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentProperty[]) : [];
  } catch {
    return [];
  }
}

function write(items: RecentProperty[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch {
    // ignore storage failures
  }
}

export function useRecentlyViewed() {
  const [items, setItems] = useState<RecentProperty[]>([]);

  useEffect(() => {
    setItems(read());
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setItems(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const add = useCallback((item: Omit<RecentProperty, "viewedAt">) => {
    setItems((prev) => {
      const next = [
        { ...item, viewedAt: Date.now() },
        ...prev.filter((p) => p.id !== item.id),
      ].slice(0, MAX_ITEMS);
      write(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { items, add, clear };
}
