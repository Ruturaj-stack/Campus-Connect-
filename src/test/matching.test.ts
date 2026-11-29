import { describe, expect, it } from "vitest";
import { compatibility } from "@/lib/campus";
describe("roommate matching", () => {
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
