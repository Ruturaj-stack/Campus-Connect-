import { useSyncExternalStore } from "react";
import {
  clearRecentlyViewed,
  getRecentlyViewed,
  subscribeRecentlyViewed,
  type RecentlyViewedItem,
} from "@/lib/recently-viewed";

const emptySnapshot: RecentlyViewedItem[] = [];

export function useRecentlyViewed() {
  const items = useSyncExternalStore(
    subscribeRecentlyViewed,
    getRecentlyViewed,
    () => emptySnapshot,
  );
  return { items, clear: clearRecentlyViewed };
}
