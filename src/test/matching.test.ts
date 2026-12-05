import { describe, expect, it } from "vitest";
import { compatibility } from "@/lib/campus";
describe("roommate matching", () => {
  const base = {
    budget_min: 5000,
    budget_max: 8000,
    preferred_location: "Dadar",
    food: "Vegetarian",
    lifestyle: "Quiet",
    sleep_schedule: "Early bird",
    sharing: "Two sharing",
  };
  it("uses the 30% budget weight", () =>
    expect(compatibility(base, { ...base, budget_min: 9000, budget_max: 11000 }).score).toBe(70));
  it("uses the 20% location weight", () =>
    expect(compatibility(base, { ...base, preferred_location: "Bandra" }).score).toBe(80));
  it("uses the 15% food weight", () =>
    expect(compatibility(base, { ...base, food: "Vegan" }).score).toBe(85));
  it("uses the 15% lifestyle weight", () =>
    expect(compatibility(base, { ...base, lifestyle: "Social" }).score).toBe(85));
  it("uses the 10% sleep weight", () =>
    expect(compatibility(base, { ...base, sleep_schedule: "Night owl" }).score).toBe(90));
  it("uses the 10% sharing weight", () =>
    expect(compatibility(base, { ...base, sharing: "Private room" }).score).toBe(90));
  it("scores identical preferences 100%", () => {
    const p = {
      budget_min: 5000,
      budget_max: 8000,
      preferred_location: "Dadar",
      food: "Veg",
      lifestyle: "Quiet",
      sleep_schedule: "Early",
      sharing: "Two",
    };
    expect(compatibility(p, p).score).toBe(100);
  });
  it("weights location at 20% of budget+location", () => {
    expect(
      compatibility(
        { budget_min: 0, budget_max: 10, preferred_location: "A" },
        { budget_min: 0, budget_max: 10, preferred_location: "B" },
      ).score,
    ).toBe(60);
  });
  it("ignores missing preferences", () => {
    expect(compatibility({ food: "Veg" }, {}).score).toBeNull();
  });
});
