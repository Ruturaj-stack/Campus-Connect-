import type { Database } from "@/integrations/supabase/types";
import { BRAND_NAME } from "@/lib/brand";
export type Row<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export const propertyTypes = [
  "PG",
  "Private room",
  "Shared room",
  "Flat",
  "Hostel",
  "Studio apartment",
];
export function profileNextStep(accountRole: string, selectedRole: string): 2 | 3 {
  return accountRole === "student" || accountRole === "owner"
    ? selectedRole === "student"
      ? 2
      : 3
    : 3;
}
export function errorMessage(error: unknown, fallback: string): string {
  return error &&
    typeof error === "object" &&
    "message" in error &&
    typeof error.message === "string"
    ? error.message
    : fallback;
}
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | ${BRAND_NAME}` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | ${BRAND_NAME}` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
export type Preferences = {
  budget_min?: number;
  budget_max?: number;
  preferred_location?: string;
  food?: string;
  lifestyle?: string;
  sleep_schedule?: string;
  sharing?: string;
};
export const matchWeights = {
  budget: 30,
  location: 20,
  food: 15,
  lifestyle: 15,
  sleep: 10,
  sharing: 10,
};
export function compatibility(a: Preferences, b: Preferences) {
  let earned = 0,
    total = 0;
  const shared: string[] = [];
  const different: string[] = [];
  if (a.budget_max && b.budget_max) {
    total += 30;
    const overlap = Math.max(
      0,
      Math.min(a.budget_max, b.budget_max) - Math.max(a.budget_min ?? 0, b.budget_min ?? 0),
    );
    const span =
      Math.max(a.budget_max, b.budget_max) - Math.min(a.budget_min ?? 0, b.budget_min ?? 0);
    earned += 30 * (span === 0 ? 1 : overlap / span);
    (overlap > 0 ? shared : different).push("Budget");
  }
  const keys = [
    ["preferred_location", 20, "Location"],
    ["food", 15, "Food"],
    ["lifestyle", 15, "Lifestyle"],
    ["sleep_schedule", 10, "Sleep schedule"],
    ["sharing", 10, "Room sharing"],
  ] as const;
  for (const [key, weight, label] of keys) {
    if (a[key]?.trim() && b[key]?.trim()) {
      total += weight;
      if (a[key]?.toLowerCase().trim() === b[key]?.toLowerCase().trim()) {
        earned += weight;
        shared.push(label);
      } else different.push(label);
    }
  }
  return { score: total ? Math.round((earned / total) * 100) : null, shared, different };
}
