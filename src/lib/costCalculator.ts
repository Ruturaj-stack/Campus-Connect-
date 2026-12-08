import type { Json } from "@/integrations/supabase/types";
import type { Row } from "@/lib/campus";
import {
  AC_USAGE_CONFIG,
  COMMUTE_DAYS_RANGE,
  COMMUTE_MODE_CONFIG,
  DEFAULT_CALCULATOR_INPUTS,
  ROUND_TRIP_LEGS_PER_DAY,
  STAY_DURATION_RANGE,
  type AcUsage,
  type CommuteMode,
  type SharingType,
} from "./costConfig";

export type ElectricityMode = "included" | "fixed" | "per_unit" | "split_actual";
export type WaterMode = "included" | "fixed";
export type WifiMode = "included" | "fixed";
export type FoodMode = "not_available" | "included" | "optional";
export type LaundryMode = "included" | "paid" | "self";

export interface FoodPlan {
  name: string;
  monthly_price: number;
  meals_per_day: number;
}

export interface OtherCharge {
  label: string;
  amount: number;
  frequency: "monthly" | "one_time";
}

export interface SharingOption {
  type: SharingType;
  rent_per_person: number;
  available_beds: number;
}

export interface PropertyCosts {
  id?: string;
  property_id: string;
  monthly_rent: number;
  security_deposit: number;
  deposit_refundable: boolean;
  brokerage_fee: number;
  maintenance_monthly: number;
  electricity_mode: ElectricityMode;
  electricity_fixed_monthly: number;
  electricity_rate_per_unit: number;
  ac_extra_monthly: number;
  water_mode: WaterMode;
  water_monthly: number;
  wifi_mode: WifiMode;
  wifi_monthly: number;
  food_mode: FoodMode;
  food_plans: FoodPlan[];
  laundry_mode: LaundryMode;
  laundry_monthly: number;
  cleaning_monthly: number;
  parking_monthly: number;
  other_charges: OtherCharge[];
  sharing_options: SharingOption[];
  distance_to_campus_km: number;
  updated_at?: string;
  isIncomplete?: boolean;
}

export interface CalculatorInputs {
  sharingType?: SharingType | "";
  stayDurationMonths: number;
  foodPlan: string;
  laundryOpted: boolean;
  acUsage: AcUsage;
  estimatedMonthlyUnits: number;
  numberOfOccupants: number;
  commuteMode: CommuteMode;
  commuteDaysPerMonth: number;
  includeDepositAsCost: boolean;
}

export interface CostBreakdownItem {
  key: string;
  label: string;
  amount: number;
  note: string;
  included: boolean;
  estimated: boolean;
}

export interface OneTimeCostItem {
  key: string;
  label: string;
  amount: number;
  note: string;
  countedInTotal: boolean;
}

export interface CostResult {
  listedRent: number;
  monthlyBreakdown: CostBreakdownItem[];
  oneTimeCosts: OneTimeCostItem[];
  lockedInDeposit: number;
  monthlyTotal: number;
  oneTimeTotal: number;
  totalForStay: number;
  effectiveMonthlyCost: number;
  hiddenCostGap: number;
  hiddenCostGapPercent: number;
  stayDurationMonths: number;
  lowConfidence: boolean;
  lowConfidenceReasons: string[];
}

function toNonNegativeNumber(value: unknown, fallback = 0): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function toRupees(value: unknown): number {
  return Math.round(toNonNegativeNumber(value, 0));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseFoodPlans(raw: Json | unknown): FoodPlan[] {
  if (!Array.isArray(raw)) return [];
  const plans: FoodPlan[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item["name"] === "string" ? item["name"].trim() : "";
    if (!name) continue;
    plans.push({
      name,
      monthly_price: toNonNegativeNumber(item["monthly_price"]),
      meals_per_day: Math.max(1, Math.round(toNonNegativeNumber(item["meals_per_day"], 1))),
    });
  }
  return plans;
}

export function parseOtherCharges(raw: Json | unknown): OtherCharge[] {
  if (!Array.isArray(raw)) return [];
  const charges: OtherCharge[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const label = typeof item["label"] === "string" ? item["label"].trim() : "";
    if (!label) continue;
    const freq = item["frequency"] === "one_time" ? "one_time" : "monthly";
    charges.push({
      label,
      amount: toNonNegativeNumber(item["amount"]),
      frequency: freq,
    });
  }
  return charges;
}

export function parseSharingOptions(raw: Json | unknown): SharingOption[] {
  if (!Array.isArray(raw)) return [];
  const options: SharingOption[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const t = item["type"];
    if (t !== "single" && t !== "double" && t !== "triple") continue;
    options.push({
      type: t,
      rent_per_person: toNonNegativeNumber(item["rent_per_person"]),
      available_beds: Math.round(toNonNegativeNumber(item["available_beds"])),
    });
  }
  return options;
}

export function normalizePropertyCosts(row: Row<"property_costs">): PropertyCosts {
  return {
    id: row.id,
    property_id: row.property_id,
    monthly_rent: toNonNegativeNumber(row.monthly_rent),
    security_deposit: toNonNegativeNumber(row.security_deposit),
    deposit_refundable: Boolean(row.deposit_refundable),
    brokerage_fee: toNonNegativeNumber(row.brokerage_fee),
    maintenance_monthly: toNonNegativeNumber(row.maintenance_monthly),
    electricity_mode: row.electricity_mode,
    electricity_fixed_monthly: toNonNegativeNumber(row.electricity_fixed_monthly),
    electricity_rate_per_unit: toNonNegativeNumber(row.electricity_rate_per_unit),
    ac_extra_monthly: toNonNegativeNumber(row.ac_extra_monthly),
    water_mode: row.water_mode,
    water_monthly: toNonNegativeNumber(row.water_monthly),
    wifi_mode: row.wifi_mode,
    wifi_monthly: toNonNegativeNumber(row.wifi_monthly),
    food_mode: row.food_mode,
    food_plans: parseFoodPlans(row.food_plans),
    laundry_mode: row.laundry_mode,
    laundry_monthly: toNonNegativeNumber(row.laundry_monthly),
    cleaning_monthly: toNonNegativeNumber(row.cleaning_monthly),
    parking_monthly: toNonNegativeNumber(row.parking_monthly),
    other_charges: parseOtherCharges(row.other_charges),
    sharing_options: parseSharingOptions(row.sharing_options),
    distance_to_campus_km: toNonNegativeNumber(row.distance_to_campus_km),
    updated_at: row.updated_at,
    isIncomplete: false,
  };
}

export function createFallbackPropertyCosts(property: {
  id: string;
  rent: number;
  deposit: number;
  food?: boolean;
}): PropertyCosts {
  return {
    property_id: property.id,
    monthly_rent: toNonNegativeNumber(property.rent),
    security_deposit: toNonNegativeNumber(property.deposit),
    deposit_refundable: true,
    brokerage_fee: 0,
    maintenance_monthly: 0,
    electricity_mode: "included",
    electricity_fixed_monthly: 0,
    electricity_rate_per_unit: 0,
    ac_extra_monthly: 0,
    water_mode: "included",
    water_monthly: 0,
    wifi_mode: "included",
    wifi_monthly: 0,
    food_mode: property.food ? "included" : "not_available",
    food_plans: [],
    laundry_mode: "self",
    laundry_monthly: 0,
    cleaning_monthly: 0,
    parking_monthly: 0,
    other_charges: [],
    sharing_options: [],
    distance_to_campus_km: 0,
    isIncomplete: true,
  };
}

function clampDuration(months: number): number {
  const rounded = Math.round(
    toNonNegativeNumber(months, DEFAULT_CALCULATOR_INPUTS.stayDurationMonths),
  );
  return Math.min(STAY_DURATION_RANGE.max, Math.max(STAY_DURATION_RANGE.min, rounded));
}

function clampCommuteDays(days: number): number {
  const rounded = Math.round(
    toNonNegativeNumber(days, DEFAULT_CALCULATOR_INPUTS.commuteDaysPerMonth),
  );
  return Math.min(COMMUTE_DAYS_RANGE.max, Math.max(COMMUTE_DAYS_RANGE.min, rounded));
}

function resolveSharingRent(
  costs: PropertyCosts,
  sharingType: SharingType | "" | undefined,
): {
  rent: number;
  note: string;
} {
  const options = costs.sharing_options ?? [];
  if (sharingType) {
    const match = options.find((o) => o.type === sharingType);
    if (match) {
      return {
        rent: toRupees(match.rent_per_person),
        note: `${match.type.charAt(0).toUpperCase() + match.type.slice(1)} sharing`,
      };
    }
  }
  return {
    rent: toRupees(costs.monthly_rent),
    note: "Base monthly rent",
  };
}

function computeElectricityItem(
  costs: PropertyCosts,
  inputs: CalculatorInputs,
  occupants: number,
  lowConfidenceReasons: string[],
): CostBreakdownItem {
  const acSpec = AC_USAGE_CONFIG[inputs.acUsage] ?? AC_USAGE_CONFIG.none;
  const acExtra = toNonNegativeNumber(costs.ac_extra_monthly) * acSpec.extraMultiplier;

  if (costs.electricity_mode === "included") {
    const extraAmount = Math.round(acExtra);
    if (extraAmount > 0) {
      return {
        key: "electricity",
        label: "Electricity & AC",
        amount: extraAmount,
        note: `Base electricity included; ${acSpec.label} AC surcharge`,
        included: false,
        estimated: false,
      };
    }
    return {
      key: "electricity",
      label: "Electricity",
      amount: 0,
      note: "Included in rent",
      included: true,
      estimated: false,
    };
  }

  if (costs.electricity_mode === "fixed") {
    const total = Math.round(toNonNegativeNumber(costs.electricity_fixed_monthly) + acExtra);
    return {
      key: "electricity",
      label: "Electricity",
      amount: total,
      note: acExtra > 0 ? `Fixed charge + ${acSpec.label} AC` : "Fixed monthly charge",
      included: false,
      estimated: false,
    };
  }

  if (costs.electricity_mode === "per_unit") {
    const units = toNonNegativeNumber(inputs.estimatedMonthlyUnits) + acSpec.estimatedUnits;
    const rate = toNonNegativeNumber(costs.electricity_rate_per_unit);
    const amount = Math.round(units * rate + acExtra);
    lowConfidenceReasons.push("Electricity is estimated from monthly unit usage");
    return {
      key: "electricity",
      label: "Electricity",
      amount,
      note: `${Math.round(units)} units × ₹${rate}/unit${acExtra > 0 ? " + AC" : ""}`,
      included: false,
      estimated: true,
    };
  }

  // split_actual
  const sharedBase = toNonNegativeNumber(costs.electricity_fixed_monthly) + acExtra;
  const amount = Math.round(sharedBase / occupants);
  lowConfidenceReasons.push("Shared electricity bill is estimated and split by occupants");
  return {
    key: "electricity",
    label: "Electricity (shared)",
    amount,
    note: occupants > 1 ? `Split across ${occupants} occupants` : "Estimated actual bill",
    included: false,
    estimated: true,
  };
}

export function calculateActualCost(
  costs: PropertyCosts,
  rawInputs: Partial<CalculatorInputs> = {},
): CostResult {
  const inputs: CalculatorInputs = {
    ...DEFAULT_CALCULATOR_INPUTS,
    ...rawInputs,
  };

  const duration = clampDuration(inputs.stayDurationMonths);
  const occupants = Math.max(1, Math.round(toNonNegativeNumber(inputs.numberOfOccupants, 1)));
  const commuteDays = clampCommuteDays(inputs.commuteDaysPerMonth);
  const lowConfidenceReasons: string[] = [];

  if (costs.isIncomplete) {
    lowConfidenceReasons.push("Owner has not added full cost details yet");
  }

  const monthlyBreakdown: CostBreakdownItem[] = [];

  // 1. Rent
  const rentInfo = resolveSharingRent(costs, inputs.sharingType);
  monthlyBreakdown.push({
    key: "rent",
    label: "Monthly rent",
    amount: rentInfo.rent,
    note: rentInfo.note,
    included: false,
    estimated: false,
  });

  // 2. Maintenance
  const maintenance = toRupees(costs.maintenance_monthly);
  if (maintenance > 0) {
    monthlyBreakdown.push({
      key: "maintenance",
      label: "Maintenance",
      amount: maintenance,
      note: "Monthly society/building upkeep",
      included: false,
      estimated: false,
    });
  }

  // 3. Electricity & AC
  monthlyBreakdown.push(computeElectricityItem(costs, inputs, occupants, lowConfidenceReasons));

  // 4. Water
  if (costs.water_mode === "included") {
    monthlyBreakdown.push({
      key: "water",
      label: "Water",
      amount: 0,
      note: "Included in rent",
      included: true,
      estimated: false,
    });
  } else {
    monthlyBreakdown.push({
      key: "water",
      label: "Water",
      amount: toRupees(costs.water_monthly),
      note: "Fixed monthly charge",
      included: false,
      estimated: false,
    });
  }

  // 5. Wi-Fi
  if (costs.wifi_mode === "included") {
    monthlyBreakdown.push({
      key: "wifi",
      label: "Wi-Fi",
      amount: 0,
      note: "Included in rent",
      included: true,
      estimated: false,
    });
  } else {
    const wifiTotal = toNonNegativeNumber(costs.wifi_monthly);
    const wifiShare = Math.round(wifiTotal / occupants);
    monthlyBreakdown.push({
      key: "wifi",
      label: "Wi-Fi",
      amount: wifiShare,
      note: occupants > 1 ? `Split across ${occupants} occupants` : "Fixed monthly plan",
      included: false,
      estimated: false,
    });
  }

  // 6. Food
  if (costs.food_mode === "included") {
    monthlyBreakdown.push({
      key: "food",
      label: "Food / Meals",
      amount: 0,
      note: "Included in rent",
      included: true,
      estimated: false,
    });
  } else if (costs.food_mode === "optional") {
    const plans = costs.food_plans ?? [];
    const selected =
      inputs.foodPlan && inputs.foodPlan !== "none"
        ? plans.find((plan) => plan.name.toLowerCase() === inputs.foodPlan.toLowerCase())
        : undefined;
    monthlyBreakdown.push({
      key: "food",
      label: "Food / Meal plan",
      amount: selected ? toRupees(selected.monthly_price) : 0,
      note: selected
        ? `${selected.name} (${selected.meals_per_day} meals/day)`
        : "No meal plan selected",
      included: false,
      estimated: false,
    });
  } else {
    monthlyBreakdown.push({
      key: "food",
      label: "Food / Meals",
      amount: 0,
      note: "Not offered by property",
      included: false,
      estimated: false,
    });
  }

  // 7. Laundry
  if (costs.laundry_mode === "included") {
    monthlyBreakdown.push({
      key: "laundry",
      label: "Laundry",
      amount: 0,
      note: "Included in rent",
      included: true,
      estimated: false,
    });
  } else if (costs.laundry_mode === "paid") {
    monthlyBreakdown.push({
      key: "laundry",
      label: "Laundry",
      amount: inputs.laundryOpted ? toRupees(costs.laundry_monthly) : 0,
      note: inputs.laundryOpted ? "Optional laundry service" : "Not opted",
      included: false,
      estimated: false,
    });
  }

  // 8. Cleaning & Parking
  const cleaning = toRupees(costs.cleaning_monthly);
  if (cleaning > 0) {
    monthlyBreakdown.push({
      key: "cleaning",
      label: "Housekeeping / Cleaning",
      amount: cleaning,
      note: "Monthly cleaning fee",
      included: false,
      estimated: false,
    });
  }

  const parking = toRupees(costs.parking_monthly);
  if (parking > 0) {
    monthlyBreakdown.push({
      key: "parking",
      label: "Parking",
      amount: parking,
      note: "Monthly vehicle parking",
      included: false,
      estimated: false,
    });
  }

  // 9. Other monthly charges
  const otherCharges = costs.other_charges ?? [];
  otherCharges.forEach((charge, idx) => {
    if (charge.frequency === "monthly") {
      monthlyBreakdown.push({
        key: `other_monthly_${idx}`,
        label: charge.label,
        amount: toRupees(charge.amount),
        note: "Recurring monthly charge",
        included: false,
        estimated: false,
      });
    }
  });

  // 10. Commute
  const distanceKm = toNonNegativeNumber(costs.distance_to_campus_km);
  const commuteSpec = COMMUTE_MODE_CONFIG[inputs.commuteMode] ?? COMMUTE_MODE_CONFIG.walk;
  const commuteAmount = Math.round(
    distanceKm * ROUND_TRIP_LEGS_PER_DAY * commuteSpec.ratePerKm * commuteDays,
  );
  if (distanceKm > 0 || commuteAmount > 0) {
    monthlyBreakdown.push({
      key: "commute",
      label: `Commute (${commuteSpec.label})`,
      amount: commuteAmount,
      note:
        commuteSpec.ratePerKm === 0
          ? `${distanceKm} km from campus (walkable)`
          : `${distanceKm} km × 2 trips × ${commuteDays} days @ ₹${commuteSpec.ratePerKm}/km`,
      included: false,
      estimated: commuteAmount > 0,
    });
  }

  // One-time costs & refundable deposit
  const oneTimeCosts: OneTimeCostItem[] = [];
  const depositAmount = toRupees(costs.security_deposit);
  const lockedInDeposit = costs.deposit_refundable ? depositAmount : 0;

  if (depositAmount > 0 && !costs.deposit_refundable) {
    oneTimeCosts.push({
      key: "security_deposit",
      label: "Security deposit (non-refundable)",
      amount: depositAmount,
      note: inputs.includeDepositAsCost ? "Counted toward total stay cost" : "Excluded by toggle",
      countedInTotal: Boolean(inputs.includeDepositAsCost),
    });
  }

  const brokerage = toRupees(costs.brokerage_fee);
  if (brokerage > 0) {
    oneTimeCosts.push({
      key: "brokerage",
      label: "Brokerage / Onboarding fee",
      amount: brokerage,
      note: "One-time fee",
      countedInTotal: true,
    });
  }

  otherCharges.forEach((charge, idx) => {
    if (charge.frequency === "one_time" && toRupees(charge.amount) > 0) {
      oneTimeCosts.push({
        key: `other_one_time_${idx}`,
        label: charge.label,
        amount: toRupees(charge.amount),
        note: "One-time charge",
        countedInTotal: true,
      });
    }
  });

  const monthlyTotal = monthlyBreakdown.reduce((sum, item) => sum + item.amount, 0);
  const oneTimeTotal = oneTimeCosts
    .filter((item) => item.countedInTotal)
    .reduce((sum, item) => sum + item.amount, 0);

  const totalForStay = monthlyTotal * duration + oneTimeTotal;
  const effectiveMonthlyCost = Math.round(totalForStay / duration);
  const listedRent = rentInfo.rent;
  const hiddenCostGap = effectiveMonthlyCost - listedRent;
  const hiddenCostGapPercent = listedRent > 0 ? Math.round((hiddenCostGap / listedRent) * 100) : 0;

  return {
    listedRent,
    monthlyBreakdown,
    oneTimeCosts,
    lockedInDeposit,
    monthlyTotal,
    oneTimeTotal,
    totalForStay,
    effectiveMonthlyCost,
    hiddenCostGap,
    hiddenCostGapPercent,
    stayDurationMonths: duration,
    lowConfidence: lowConfidenceReasons.length > 0,
    lowConfidenceReasons,
  };
}
