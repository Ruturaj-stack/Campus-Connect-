export type CommuteMode = "walk" | "bus" | "bike" | "auto" | "metro";
export type AcUsage = "none" | "light" | "heavy";
export type SharingType = "single" | "double" | "triple";

export const STAY_DURATION_RANGE = {
  min: 1,
  max: 48,
  default: 10,
} as const;

export const COMMUTE_DAYS_RANGE = {
  min: 0,
  max: 31,
  default: 24,
} as const;

export const ROUND_TRIP_LEGS_PER_DAY = 2;
export const DEFAULT_ESTIMATED_MONTHLY_UNITS = 80;
export const DEFAULT_OCCUPANTS = 1;

export const COMMUTE_MODE_CONFIG: Record<
  CommuteMode,
  { label: string; ratePerKm: number; description: string }
> = {
  walk: { label: "Walk", ratePerKm: 0, description: "₹0/km" },
  bus: { label: "Bus", ratePerKm: 3, description: "₹3/km" },
  bike: { label: "Bike", ratePerKm: 4.5, description: "₹4.5/km" },
  metro: { label: "Metro", ratePerKm: 5, description: "₹5/km" },
  auto: { label: "Auto", ratePerKm: 15, description: "₹15/km" },
};

export const AC_USAGE_CONFIG: Record<
  AcUsage,
  { label: string; extraMultiplier: number; estimatedUnits: number }
> = {
  none: { label: "No AC", extraMultiplier: 0, estimatedUnits: 0 },
  light: { label: "Light (4–5 hrs)", extraMultiplier: 0.5, estimatedUnits: 60 },
  heavy: { label: "Heavy (8+ hrs)", extraMultiplier: 1, estimatedUnits: 140 },
};

export interface CalculatorPreferences {
  sharingType: SharingType | "";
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

export const DEFAULT_CALCULATOR_INPUTS: CalculatorPreferences = {
  sharingType: "",
  stayDurationMonths: STAY_DURATION_RANGE.default,
  foodPlan: "none",
  laundryOpted: false,
  acUsage: "none",
  estimatedMonthlyUnits: DEFAULT_ESTIMATED_MONTHLY_UNITS,
  numberOfOccupants: DEFAULT_OCCUPANTS,
  commuteMode: "walk",
  commuteDaysPerMonth: COMMUTE_DAYS_RANGE.default,
  includeDepositAsCost: true,
};

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return inrFormatter.format(Object.is(safe, -0) ? 0 : safe);
}
