import { z } from "zod";
import type { PropertyCosts } from "@/lib/costCalculator";

const foodPlanSchema = z.object({
  name: z.string().trim().min(1, "Plan name is required").max(80),
  monthly_price: z.coerce.number().min(0, "Must be 0 or more").max(100000),
  meals_per_day: z.coerce.number().int().min(1, "At least 1 meal").max(5),
});

const otherChargeSchema = z.object({
  label: z.string().trim().min(1, "Label is required").max(80),
  amount: z.coerce.number().min(0, "Must be 0 or more").max(500000),
  frequency: z.enum(["monthly", "one_time"]),
});

const sharingOptionSchema = z.object({
  type: z.enum(["single", "double", "triple"]),
  rent_per_person: z.coerce.number().min(0, "Must be 0 or more").max(200000),
  available_beds: z.coerce.number().int().min(0, "Must be 0 or more").max(100),
});

export const ownerCostDetailsSchema = z.object({
  monthly_rent: z.coerce.number().min(0, "Rent must be 0 or more").max(500000),
  security_deposit: z.coerce.number().min(0, "Deposit must be 0 or more").max(2000000),
  deposit_refundable: z.boolean(),
  brokerage_fee: z.coerce.number().min(0).max(500000),
  maintenance_monthly: z.coerce.number().min(0).max(100000),
  electricity_mode: z.enum(["included", "fixed", "per_unit", "split_actual"]),
  electricity_fixed_monthly: z.coerce.number().min(0).max(100000),
  electricity_rate_per_unit: z.coerce.number().min(0).max(100),
  ac_extra_monthly: z.coerce.number().min(0).max(100000),
  water_mode: z.enum(["included", "fixed"]),
  water_monthly: z.coerce.number().min(0).max(50000),
  wifi_mode: z.enum(["included", "fixed"]),
  wifi_monthly: z.coerce.number().min(0).max(50000),
  food_mode: z.enum(["not_available", "included", "optional"]),
  food_plans: z.array(foodPlanSchema).max(6),
  laundry_mode: z.enum(["included", "paid", "self"]),
  laundry_monthly: z.coerce.number().min(0).max(50000),
  cleaning_monthly: z.coerce.number().min(0).max(50000),
  parking_monthly: z.coerce.number().min(0).max(50000),
  distance_to_campus_km: z.coerce.number().min(0).max(100),
  other_charges: z.array(otherChargeSchema).max(10),
  sharing_options: z.array(sharingOptionSchema).max(3),
});

export type OwnerCostDetailsValues = z.infer<typeof ownerCostDetailsSchema>;

export function toOwnerCostDefaults(
  existing: PropertyCosts | null | undefined,
  baseRent: number,
  baseDeposit: number,
  hasFood: boolean,
): OwnerCostDetailsValues {
  return {
    monthly_rent: existing?.monthly_rent ?? baseRent,
    security_deposit: existing?.security_deposit ?? baseDeposit,
    deposit_refundable: existing?.deposit_refundable ?? true,
    brokerage_fee: existing?.brokerage_fee ?? 0,
    maintenance_monthly: existing?.maintenance_monthly ?? 0,
    electricity_mode: existing?.electricity_mode ?? "included",
    electricity_fixed_monthly: existing?.electricity_fixed_monthly ?? 0,
    electricity_rate_per_unit: existing?.electricity_rate_per_unit ?? 0,
    ac_extra_monthly: existing?.ac_extra_monthly ?? 0,
    water_mode: existing?.water_mode ?? "included",
    water_monthly: existing?.water_monthly ?? 0,
    wifi_mode: existing?.wifi_mode ?? "included",
    wifi_monthly: existing?.wifi_monthly ?? 0,
    food_mode: existing?.food_mode ?? (hasFood ? "included" : "not_available"),
    food_plans: existing?.food_plans ?? [],
    laundry_mode: existing?.laundry_mode ?? "self",
    laundry_monthly: existing?.laundry_monthly ?? 0,
    cleaning_monthly: existing?.cleaning_monthly ?? 0,
    parking_monthly: existing?.parking_monthly ?? 0,
    distance_to_campus_km: existing?.distance_to_campus_km ?? 1,
    other_charges: existing?.other_charges ?? [],
    sharing_options: existing?.sharing_options ?? [],
  };
}
