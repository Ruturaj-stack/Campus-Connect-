import { useCallback, useEffect, useMemo, useState } from "react";
import {
  calculateActualCost,
  createFallbackPropertyCosts,
  type CalculatorInputs,
  type CostResult,
  type PropertyCosts,
} from "@/lib/costCalculator";
import { type CalculatorPreferences } from "@/lib/costConfig";
import { useCalculatorPreferences } from "./use-calculator-preferences";

export function useCostCalculator(
  costs: PropertyCosts | null | undefined,
  fallbackProperty?: { id: string; rent: number; deposit: number; food?: boolean },
) {
  const { preferences, updatePreferences, resetPreferences } = useCalculatorPreferences();

  const resolvedCosts = useMemo<PropertyCosts | null>(() => {
    if (costs) return costs;
    if (fallbackProperty) return createFallbackPropertyCosts(fallbackProperty);
    return null;
  }, [costs, fallbackProperty]);

  const [localOverrides, setLocalOverrides] = useState<Partial<CalculatorInputs>>({});

  // Sync property-specific defaults when costs change (e.g. sharing option or optional food plan)
  useEffect(() => {
    if (!resolvedCosts) return;
    setLocalOverrides((prev) => {
      const next: Partial<CalculatorInputs> = { ...prev };
      const availableTypes = resolvedCosts.sharing_options.map((o) => o.type);
      if (availableTypes.length > 0) {
        const current = prev.sharingType ?? preferences.sharingType;
        if (!current || !availableTypes.includes(current)) {
          next.sharingType = availableTypes[0] ?? "";
        }
      } else {
        next.sharingType = "";
      }

      if (resolvedCosts.food_mode === "optional" && resolvedCosts.food_plans.length > 0) {
        const currentPlan = prev.foodPlan ?? preferences.foodPlan;
        const planExists = resolvedCosts.food_plans.some(
          (p) => p.name.toLowerCase() === currentPlan.toLowerCase(),
        );
        if (currentPlan !== "none" && !planExists) {
          next.foodPlan = "none";
        }
      }
      return next;
    });
  }, [resolvedCosts, preferences.foodPlan, preferences.sharingType]);

  const inputs = useMemo<CalculatorInputs>(
    () => ({
      ...preferences,
      ...localOverrides,
    }),
    [preferences, localOverrides],
  );

  const updateInput = useCallback(
    <K extends keyof CalculatorInputs>(key: K, value: CalculatorInputs[K]) => {
      setLocalOverrides((prev) => ({ ...prev, [key]: value }));
      if (key in preferences) {
        updatePreferences({ [key]: value } as Partial<CalculatorPreferences>);
      }
    },
    [preferences, updatePreferences],
  );

  const reset = useCallback(() => {
    setLocalOverrides({});
    resetPreferences();
  }, [resetPreferences]);

  const result = useMemo<CostResult | null>(() => {
    if (!resolvedCosts) return null;
    return calculateActualCost(resolvedCosts, inputs);
  }, [resolvedCosts, inputs]);

  return {
    costs: resolvedCosts,
    inputs,
    updateInput,
    reset,
    result,
  };
}
