import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import type { Json } from "@/integrations/supabase/types";
import {
  COMMUTE_DAYS_RANGE,
  DEFAULT_CALCULATOR_INPUTS,
  STAY_DURATION_RANGE,
  type AcUsage,
  type CalculatorPreferences,
  type CommuteMode,
  type SharingType,
} from "@/lib/costConfig";

const STORAGE_KEY = "campusconnect:calculator-preferences";

const VALID_COMMUTE: ReadonlySet<string> = new Set<CommuteMode>([
  "walk",
  "bus",
  "bike",
  "auto",
  "metro",
]);
const VALID_AC: ReadonlySet<string> = new Set<AcUsage>(["none", "light", "heavy"]);
const VALID_SHARING: ReadonlySet<string> = new Set<SharingType | "">([
  "",
  "single",
  "double",
  "triple",
]);

function sanitizePreferences(raw: unknown): CalculatorPreferences {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_CALCULATOR_INPUTS };
  }
  const obj = raw as Record<string, unknown>;
  const stayRaw = Number(obj["stayDurationMonths"]);
  const unitsRaw = Number(obj["estimatedMonthlyUnits"]);
  const occRaw = Number(obj["numberOfOccupants"]);
  const daysRaw = Number(obj["commuteDaysPerMonth"]);

  return {
    sharingType:
      typeof obj["sharingType"] === "string" && VALID_SHARING.has(obj["sharingType"])
        ? (obj["sharingType"] as SharingType | "")
        : DEFAULT_CALCULATOR_INPUTS.sharingType,
    stayDurationMonths: Number.isFinite(stayRaw)
      ? Math.min(STAY_DURATION_RANGE.max, Math.max(STAY_DURATION_RANGE.min, Math.round(stayRaw)))
      : DEFAULT_CALCULATOR_INPUTS.stayDurationMonths,
    foodPlan:
      typeof obj["foodPlan"] === "string" && obj["foodPlan"].trim()
        ? obj["foodPlan"].trim()
        : DEFAULT_CALCULATOR_INPUTS.foodPlan,
    laundryOpted:
      typeof obj["laundryOpted"] === "boolean"
        ? obj["laundryOpted"]
        : DEFAULT_CALCULATOR_INPUTS.laundryOpted,
    acUsage:
      typeof obj["acUsage"] === "string" && VALID_AC.has(obj["acUsage"])
        ? (obj["acUsage"] as AcUsage)
        : DEFAULT_CALCULATOR_INPUTS.acUsage,
    estimatedMonthlyUnits:
      Number.isFinite(unitsRaw) && unitsRaw >= 0
        ? Math.round(unitsRaw)
        : DEFAULT_CALCULATOR_INPUTS.estimatedMonthlyUnits,
    numberOfOccupants:
      Number.isFinite(occRaw) && occRaw >= 1
        ? Math.round(occRaw)
        : DEFAULT_CALCULATOR_INPUTS.numberOfOccupants,
    commuteMode:
      typeof obj["commuteMode"] === "string" && VALID_COMMUTE.has(obj["commuteMode"])
        ? (obj["commuteMode"] as CommuteMode)
        : DEFAULT_CALCULATOR_INPUTS.commuteMode,
    commuteDaysPerMonth: Number.isFinite(daysRaw)
      ? Math.min(COMMUTE_DAYS_RANGE.max, Math.max(COMMUTE_DAYS_RANGE.min, Math.round(daysRaw)))
      : DEFAULT_CALCULATOR_INPUTS.commuteDaysPerMonth,
    includeDepositAsCost:
      typeof obj["includeDepositAsCost"] === "boolean"
        ? obj["includeDepositAsCost"]
        : DEFAULT_CALCULATOR_INPUTS.includeDepositAsCost,
  };
}

function readLocalPreferences(): CalculatorPreferences {
  if (typeof window === "undefined") return { ...DEFAULT_CALCULATOR_INPUTS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CALCULATOR_INPUTS };
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CALCULATOR_INPUTS };
  }
}

function writeLocalPreferences(prefs: CalculatorPreferences) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function useCalculatorPreferences() {
  const { user } = useAccount();
  const qc = useQueryClient();
  const [preferences, setPreferences] = useState<CalculatorPreferences>(() =>
    readLocalPreferences(),
  );
  const hasLocalEdits = useRef(false);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const remoteQuery = useQuery<CalculatorPreferences | null>({
    queryKey: ["calculator-preferences", user?.id ?? ""],
    enabled: Boolean(user?.id),
    staleTime: 120_000,
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("calculator_preferences")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        if (error.code === "42703" || error.code === "PGRST204") return null;
        throw error;
      }
      if (!data?.calculator_preferences) return null;
      const raw = data.calculator_preferences;
      if (
        typeof raw === "object" &&
        raw !== null &&
        !Array.isArray(raw) &&
        Object.keys(raw).length === 0
      ) {
        return null;
      }
      return sanitizePreferences(raw);
    },
  });

  useEffect(() => {
    if (!remoteQuery.data || hasLocalEdits.current) return;
    setPreferences(remoteQuery.data);
    writeLocalPreferences(remoteQuery.data);
  }, [remoteQuery.data]);

  useEffect(() => {
    return () => clearTimeout(syncTimer.current);
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<CalculatorPreferences>) => {
      hasLocalEdits.current = true;
      setPreferences((prev) => {
        const next = sanitizePreferences({ ...prev, ...patch });
        writeLocalPreferences(next);

        if (user?.id) {
          clearTimeout(syncTimer.current);
          syncTimer.current = setTimeout(() => {
            void supabase
              .from("profiles")
              .update({ calculator_preferences: next as unknown as NonNullable<Json> })
              .eq("id", user.id)
              .then(({ error }) => {
                if (!error) {
                  qc.setQueryData(["calculator-preferences", user.id], next);
                }
              });
          }, 450);
        }

        return next;
      });
    },
    [qc, user?.id],
  );

  const resetPreferences = useCallback(() => {
    updatePreferences(DEFAULT_CALCULATOR_INPUTS);
  }, [updatePreferences]);

  return {
    preferences,
    updatePreferences,
    resetPreferences,
    isSyncing: remoteQuery.isFetching,
  };
}
