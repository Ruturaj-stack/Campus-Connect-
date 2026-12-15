import { describe, expect, it } from "vitest";
import { buildAreaStats, scoreListing, type TrustListing } from "./trust-score";

const base: TrustListing = {
  id: "p1",
  owner_id: "owner-1",
  name: "Calm PG near campus",
  description: "Clean single room with bed, study table, fan, and shared kitchen. Rent includes water. Quiet building, 10 minutes from campus.",
  location: "Dombivli East",
  type: "PG",
  rent: 8000,
  deposit: 16000,
  amenities: ["wifi", "water"],
  latitude: 19.2,
  longitude: 73.1,
  available_beds: 2,
  available_from: "2026-06-01",
  status: "approved",
  updated_at: new Date().toISOString(),
  photo_count: 4,
  photos_loaded: true,
};

describe("scoreListing", () => {
  it("scores a normal complete listing as high", () => {
    const stats = { medianRent: 8000, sampleSize: 5 };
    const result = scoreListing(base, { areaStats: stats, otherListings: [] });
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(result.level).toBe("high");
    expect(result.signals.some((s) => s.label === "Price check" && s.impact === "positive")).toBe(true);
    expect(result.signals.some((s) => s.label === "Photos" && s.impact === "positive")).toBe(true);
  });

  it("flags a too-cheap listing as a price risk", () => {
    const result = scoreListing({ ...base, rent: 3000 }, { areaStats: { medianRent: 8000, sampleSize: 6 } });
    const price = result.signals.find((s) => s.key === "price");
    expect(price?.impact).toBe("risk");
    expect(price?.detail.toLowerCase()).toContain("below");
    expect(result.score).toBeLessThan(90);
  });

  it("flags missing/few photos", () => {
    const noPhotos = scoreListing({ ...base, photo_count: 0 }, { areaStats: { medianRent: 8000, sampleSize: 6 } });
    expect(noPhotos.signals.find((s) => s.key === "photos")?.impact).toBe("unknown");
    const onePhoto = scoreListing({ ...base, photo_count: 1 }, { areaStats: { medianRent: 8000, sampleSize: 6 } });
    expect(onePhoto.signals.find((s) => s.key === "photos")?.impact).toBe("risk");
    expect(onePhoto.score).toBeLessThan(noPhotos.score + 15);
  });

  it("flags pressure/advance-payment text", () => {
    const result = scoreListing(
      { ...base, description: "URGENT LIMITED ROOMS. Pay advance now on GPay to book today!!!" },
      { areaStats: { medianRent: 8000, sampleSize: 6 } },
    );
    const desc = result.signals.find((s) => s.key === "description");
    expect(desc?.impact).toBe("risk");
    expect(desc?.detail.toLowerCase()).toMatch(/pressure|all caps|short/);
  });

  it("handles missing data without guessing", () => {
    const result = scoreListing({ id: "p2", status: "approved" }, { areaStats: null, otherListings: [] });
    const unknowns = result.signals.filter((s) => s.impact === "unknown");
    expect(unknowns.length).toBeGreaterThanOrEqual(3);
    expect(unknowns.some((s) => s.detail.toLowerCase().includes("not enough"))).toBe(true);
    // No crash, score is bounded.
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("detects duplicate title/description across different owners", () => {
    const other: TrustListing = { ...base, id: "p-other", owner_id: "owner-2" };
    const result = scoreListing(base, { areaStats: { medianRent: 8000, sampleSize: 6 }, otherListings: [other] });
    expect(result.signals.find((s) => s.key === "duplicate")?.impact).toBe("risk");
  });

  it("does not flag duplicate when the same owner reposts", () => {
    const other: TrustListing = { ...base, id: "p-other", owner_id: "owner-1" };
    const result = scoreListing(base, { areaStats: { medianRent: 8000, sampleSize: 6 }, otherListings: [other] });
    expect(result.signals.find((s) => s.key === "duplicate")?.impact).toBe("positive");
  });

  it("builds area medians per area and type", () => {
    const stats = buildAreaStats([
      { location: "Dombivli East", type: "PG", rent: 7000 },
      { location: "Dombivli East", type: "PG", rent: 9000 },
      { location: "Dombivli East", type: "PG", rent: 8000 },
      { location: "Dombivli East", type: "Flat", rent: 20000 },
    ]);
    const pg = stats.find((s) => s.type === "pg");
    expect(pg?.medianRent).toBe(8000);
    expect(pg?.sampleSize).toBe(3);
  });
});