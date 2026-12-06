import { describe, expect, it } from "vitest";
import {
  calculateActualCost,
  createFallbackPropertyCosts,
  normalizePropertyCosts,
  type PropertyCosts,
} from "@/lib/costCalculator";
import { COMMUTE_MODE_CONFIG, formatINR } from "@/lib/costConfig";

function baseCosts(overrides: Partial<PropertyCosts> = {}): PropertyCosts {
  return {
    property_id: "prop-1",
    monthly_rent: 10000,
    security_deposit: 20000,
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
    food_mode: "not_available",
    food_plans: [],
    laundry_mode: "self",
    laundry_monthly: 0,
    cleaning_monthly: 0,
    parking_monthly: 0,
    other_charges: [],
    sharing_options: [],
    distance_to_campus_km: 0,
    ...overrides,
  };
}

describe("calculateActualCost", () => {
  it("treats all-included baseline properly with zero hidden gap", () => {
    const result = calculateActualCost(baseCosts(), { stayDurationMonths: 10 });

    expect(result.listedRent).toBe(10000);
    expect(result.monthlyTotal).toBe(10000);
    expect(result.effectiveMonthlyCost).toBe(10000);
    expect(result.totalForStay).toBe(100000);
    expect(result.hiddenCostGap).toBe(0);
    expect(result.hiddenCostGapPercent).toBe(0);
    expect(result.lockedInDeposit).toBe(20000);
    expect(result.lowConfidence).toBe(false);

    const elec = result.monthlyBreakdown.find((i) => i.key === "electricity");
    const water = result.monthlyBreakdown.find((i) => i.key === "water");
    const wifi = result.monthlyBreakdown.find((i) => i.key === "wifi");
    expect(elec?.included).toBe(true);
    expect(elec?.amount).toBe(0);
    expect(water?.included).toBe(true);
    expect(wifi?.included).toBe(true);
  });

  it("handles fixed, per_unit, and split_actual electricity modes with AC usage", () => {
    const fixed = calculateActualCost(
      baseCosts({
        electricity_mode: "fixed",
        electricity_fixed_monthly: 800,
        ac_extra_monthly: 1200,
      }),
      { acUsage: "light" },
    );
    expect(fixed.monthlyBreakdown.find((i) => i.key === "electricity")?.amount).toBe(1400);
    expect(fixed.lowConfidence).toBe(false);

    const perUnit = calculateActualCost(
      baseCosts({
        electricity_mode: "per_unit",
        electricity_rate_per_unit: 9,
        ac_extra_monthly: 0,
      }),
      { estimatedMonthlyUnits: 100, acUsage: "heavy" },
    );
    // 100 base + 140 heavy AC = 240 units * ₹9 = ₹2160
    const perUnitItem = perUnit.monthlyBreakdown.find((i) => i.key === "electricity");
    expect(perUnitItem?.amount).toBe(2160);
    expect(perUnitItem?.estimated).toBe(true);
    expect(perUnit.lowConfidence).toBe(true);

    const split = calculateActualCost(
      baseCosts({
        electricity_mode: "split_actual",
        electricity_fixed_monthly: 3000,
        ac_extra_monthly: 1000,
      }),
      { numberOfOccupants: 3, acUsage: "heavy" },
    );
    // (3000 + 1000) / 3 = 1333.33 -> 1333
    expect(split.monthlyBreakdown.find((i) => i.key === "electricity")?.amount).toBe(1333);
    expect(split.lowConfidence).toBe(true);
  });

  it("handles water, wifi splitting, food plans, laundry, cleaning, parking, and other charges", () => {
    const costs = baseCosts({
      maintenance_monthly: 400,
      water_mode: "fixed",
      water_monthly: 250,
      wifi_mode: "fixed",
      wifi_monthly: 900,
      food_mode: "optional",
      food_plans: [
        { name: "2 Meals", monthly_price: 3200, meals_per_day: 2 },
        { name: "3 Meals", monthly_price: 4500, meals_per_day: 3 },
      ],
      laundry_mode: "paid",
      laundry_monthly: 500,
      cleaning_monthly: 300,
      parking_monthly: 200,
      other_charges: [
        { label: "Gym access", amount: 350, frequency: "monthly" },
        { label: "Keycard fee", amount: 500, frequency: "one_time" },
      ],
    });

    const res = calculateActualCost(costs, {
      stayDurationMonths: 10,
      foodPlan: "3 Meals",
      laundryOpted: true,
      numberOfOccupants: 2,
    });

    // Monthly: 10000 rent + 400 maint + 0 elec + 250 water + 450 wifi + 4500 food + 500 laundry + 300 cleaning + 200 parking + 350 gym = 16950
    expect(res.monthlyTotal).toBe(16950);
    expect(res.oneTimeTotal).toBe(500);
    expect(res.totalForStay).toBe(170000);
    expect(res.effectiveMonthlyCost).toBe(17000);
    expect(res.hiddenCostGap).toBe(7000);
    expect(res.hiddenCostGapPercent).toBe(70);
  });

  it("computes commute costs from config rates and commute days", () => {
    const costs = baseCosts({ distance_to_campus_km: 2.5 });

    const walk = calculateActualCost(costs, { commuteMode: "walk", commuteDaysPerMonth: 24 });
    expect(walk.monthlyBreakdown.find((i) => i.key === "commute")?.amount).toBe(0);

    const auto = calculateActualCost(costs, { commuteMode: "auto", commuteDaysPerMonth: 20 });
    // 2.5 km * 2 * 15/km * 20 days = 1500
    const expectedAuto = Math.round(2.5 * 2 * COMMUTE_MODE_CONFIG.auto.ratePerKm * 20);
    expect(auto.monthlyBreakdown.find((i) => i.key === "commute")?.amount).toBe(expectedAuto);
  });

  it("applies sharing option rent override when selected", () => {
    const costs = baseCosts({
      monthly_rent: 12000,
      sharing_options: [
        { type: "single", rent_per_person: 16000, available_beds: 1 },
        { type: "double", rent_per_person: 11000, available_beds: 2 },
        { type: "triple", rent_per_person: 8500, available_beds: 3 },
      ],
    });

    const triple = calculateActualCost(costs, { sharingType: "triple" });
    expect(triple.listedRent).toBe(8500);
    expect(triple.monthlyTotal).toBe(8500);

    const single = calculateActualCost(costs, { sharingType: "single" });
    expect(single.listedRent).toBe(16000);
  });

  it("handles refundable vs non-refundable deposit and includeDepositAsCost toggle", () => {
    const nonRefundableIncluded = calculateActualCost(
      baseCosts({
        security_deposit: 10000,
        deposit_refundable: false,
        brokerage_fee: 5000,
      }),
      { stayDurationMonths: 10, includeDepositAsCost: true },
    );
    expect(nonRefundableIncluded.lockedInDeposit).toBe(0);
    expect(nonRefundableIncluded.oneTimeTotal).toBe(15000);
    expect(nonRefundableIncluded.totalForStay).toBe(115000);
    expect(nonRefundableIncluded.effectiveMonthlyCost).toBe(11500);

    const nonRefundableExcluded = calculateActualCost(
      baseCosts({
        security_deposit: 10000,
        deposit_refundable: false,
        brokerage_fee: 5000,
      }),
      { stayDurationMonths: 10, includeDepositAsCost: false },
    );
    expect(nonRefundableExcluded.oneTimeTotal).toBe(5000);
    expect(nonRefundableExcluded.totalForStay).toBe(105000);
    expect(nonRefundableExcluded.effectiveMonthlyCost).toBe(10500);
  });

  it("clamps stay duration, handles zero/negative/invalid values, and rounds cleanly", () => {
    const messy = baseCosts({
      monthly_rent: 9999.6,
      maintenance_monthly: -250,
      distance_to_campus_km: 1.33,
    });
    const res = calculateActualCost(messy, {
      stayDurationMonths: 99,
      commuteMode: "bike",
      commuteDaysPerMonth: 24,
      numberOfOccupants: 0,
    });

    expect(res.stayDurationMonths).toBe(48);
    expect(res.listedRent).toBe(10000);
    expect(res.monthlyBreakdown.some((i) => i.key === "maintenance")).toBe(false);
    expect(Number.isInteger(res.monthlyTotal)).toBe(true);
    expect(Number.isInteger(res.effectiveMonthlyCost)).toBe(true);
  });

  it("normalizes Supabase rows and creates incomplete fallback records", () => {
    const normalized = normalizePropertyCosts({
      id: "c-1",
      property_id: "p-1",
      monthly_rent: 8000,
      security_deposit: 16000,
      deposit_refundable: true,
      brokerage_fee: 0,
      maintenance_monthly: 200,
      electricity_mode: "included",
      electricity_fixed_monthly: 0,
      electricity_rate_per_unit: 0,
      ac_extra_monthly: 0,
      water_mode: "included",
      water_monthly: 0,
      wifi_mode: "included",
      wifi_monthly: 0,
      food_mode: "included",
      food_plans: [{ name: "Tiffin", monthly_price: 3000, meals_per_day: 2 }],
      laundry_mode: "included",
      laundry_monthly: 0,
      cleaning_monthly: 0,
      parking_monthly: 0,
      other_charges: [{ label: "Form", amount: 200, frequency: "one_time" }],
      sharing_options: [{ type: "double", rent_per_person: 8000, available_beds: 2 }],
      distance_to_campus_km: 1.5,
      updated_at: "2026-12-06T00:00:00Z",
    });

    expect(normalized.isIncomplete).toBe(false);
    expect(normalized.food_plans).toHaveLength(1);
    expect(normalized.sharing_options[0]?.type).toBe("double");

    const fallback = createFallbackPropertyCosts({
      id: "p-2",
      rent: 9500,
      deposit: 19000,
      food: true,
    });
    const fallbackResult = calculateActualCost(fallback);
    expect(fallback.isIncomplete).toBe(true);
    expect(fallbackResult.lowConfidence).toBe(true);
    expect(fallbackResult.listedRent).toBe(9500);
    expect(fallbackResult.lockedInDeposit).toBe(19000);
  });

  it("formats INR values in en-IN locale", () => {
    expect(formatINR(125000)).toBe("₹1,25,000");
    expect(formatINR(0)).toBe("₹0");
  });
});
