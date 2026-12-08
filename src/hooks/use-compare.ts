import { useSyncExternalStore } from "react";
import {
  clearCompare,
  getCompareIds,
  removeCompare,
  subscribeCompare,
  toggleCompare,
} from "@/lib/compare";

const emptySnapshot: string[] = [];

export function useCompare() {
  const ids = useSyncExternalStore(subscribeCompare, getCompareIds, () => emptySnapshot);
  return {
    ids,
    has: (id: string) => ids.includes(id),
    toggle: toggleCompare,
    remove: removeCompare,
    clear: clearCompare,
  };
}
