import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import {
  calculateActualCost,
  createFallbackPropertyCosts,
  normalizePropertyCosts,
  type CostResult,
  type PropertyCosts,
} from "@/lib/costCalculator";
import { getAreaStats } from "@/lib/trust-stats";
import { areaStatsFor, scoreListing } from "@/lib/trust-score";
import {
  COMMUTE_DAYS_RANGE,
  COMMUTE_MODE_CONFIG,
  type CommuteMode,
} from "@/lib/costConfig";
import {
  CONCIERGE_TOOL_LABELS,
  commuteModeValues,
  type ConciergeChecklist,
  type ConciergeListing,
  type ConciergeProfile,
  type ConciergeToolName,
  type PlanStep,
  type RoommateSuggestion,
} from "@/lib/concierge-schema";
import {
  clampText,
  detectLanguage,
  formatRupees,
  friendlyDate,
  firstWord,
} from "@/lib/concierge-utils";

/** Server-only tools for Move Concierge. Every tool is read-only or draft-only. */

type AppSupabase = SupabaseClient<Database>;

type PropertyRow = Pick<
  Database["public"]["Tables"]["properties"]["Row"],
  | "id"
  | "owner_id"
  | "name"
  | "rent"
  | "deposit"
  | "location"
  | "type"
  | "food"
  | "ac"
  | "furnished"
  | "amenities"
  | "available_from"
  | "available_beds"
  | "description"
  | "status"
  | "updated_at"
  | "created_at"
  | "latitude"
  | "longitude"
> & { property_images?: { url: string }[] | null };

type DetailRow = PropertyRow & {
  rules: string;
};

export type CostSummary = {
  listing_id: string;
  listing_name: string;
  listed_rent: number;
  monthly_total: number;
  effective_monthly_cost: number;
  one_time_total: number;
  locked_in_deposit: number;
  stay_duration_months: number;
  breakdown: { label: string; amount: number; note: string; included: boolean }[];
  one_time_costs: { label: string; amount: number; note: string }[];
  low_confidence: boolean;
  low_confidence_reasons: string[];
  food_included: boolean;
  food_mode: PropertyCosts["food_mode"];
  distance_km: number;
  commute_mode: string;
  commute_cost: number;
};

export type TrustListingInput = {
  id: string;
  owner_id?: string;
  name: string;
  description?: string;
  location: string;
  type: string;
  rent: number;
  deposit: number;
  amenities?: string[];
  latitude?: number | null;
  longitude?: number | null;
  available_beds?: number;
  available_from?: string | null;
  status?: string;
  updated_at?: string | null;
  created_at?: string | null;
  photo_count?: number;
};

export type ToolContext = {
  profile: ConciergeProfile;
  userId: string;
  supabase: AppSupabase;
  listings: Map<string, ConciergeListing>;
  costs: Map<string, CostSummary>;
  drafts: Map<string, { listing_id: string; message: string; language: string }>;
  checklists: Map<string, ConciergeChecklist & { listing_id: string }>;
  roommates: RoommateSuggestion[];
  roommatesAvailable: boolean;
  touched: Map<string, Set<ConciergeToolName>>;
  searchSuggestions: string[];
  trustInputs: Map<string, TrustListingInput>;
};

export type ToolOutcome = {
  response: Record<string, unknown>;
  step: PlanStep;
};

export function createToolContext(
  profile: ConciergeProfile,
  userId: string,
  supabase: AppSupabase,
): ToolContext {
  return {
    profile,
    userId,
    supabase,
    listings: new Map(),
    costs: new Map(),
    drafts: new Map(),
    checklists: new Map(),
    roommates: [],
    roommatesAvailable: false,
    touched: new Map(),
    searchSuggestions: [],
    trustInputs: new Map(),
  };
}

function touch(ctx: ToolContext, tool: ConciergeToolName, listingId: string) {
  const set = ctx.touched.get(listingId) ?? new Set<ConciergeToolName>();
  set.add(tool);
  ctx.touched.set(listingId, set);
}

function step(
  tool: ConciergeToolName,
  label: string,
  status: PlanStep["status"],
  detail?: string,
): PlanStep {
  return { tool, label, status, ...(detail ? { detail: clampText(detail, 280) } : {}) };
}

function sanitizeTerm(value: string): string {
  return value.replace(/[%_(),.\\"']/g, " ").trim();
}

const listingSelect =
  "id,owner_id,name,rent,deposit,location,type,food,ac,furnished,amenities,available_from,available_beds,description,status,updated_at,created_at,latitude,longitude,property_images(url)";

const detailSelect = `${listingSelect},rules`;

/** Maps the user's room_type choice onto the database property types. */
function propertyTypesFor(roomType: ConciergeProfile["room_type"]): string[] {
  if (roomType === "PG") return ["PG"];
  if (roomType === "flat") return ["Flat", "Studio apartment"];
  if (roomType === "room") return ["Private room", "Shared room", "Hostel"];
  return [];
}

async function fetchListings(
  filter: { area?: string; maxBudget?: number; types?: string[] },
  limit: number,
): Promise<{ rows: PropertyRow[]; error: string | null }> {
  const { publicClient } = await import("./public-client.server");
  const client = publicClient();
  let query = client
    .from("properties")
    .select(listingSelect)
    .eq("status", "approved")
    .order("rent", { ascending: true })
    .limit(limit);
  const term = sanitizeTerm(filter.area ?? "");
  if (term) {
    const institutions = await client
      .from("institutions")
      .select("id")
      .ilike("name", `%${term}%`)
      .limit(20);
    const ids = institutions.error ? [] : (institutions.data ?? []).map((row) => row.id);
    const conditions = [`location.ilike.%${term}%`, `name.ilike.%${term}%`];
    if (ids.length) conditions.push(`institution_id.in.(${ids.join(",")})`);
    query = query.or(conditions.join(","));
  }
  if (filter.types && filter.types.length === 1) query = query.eq("type", filter.types[0] ?? "");
  if (filter.types && filter.types.length > 1) query = query.in("type", filter.types);
  if (filter.maxBudget && filter.maxBudget > 0) query = query.lte("rent", filter.maxBudget);
  const result = await query;
  if (result.error) {
    console.error("[concierge] listing search failed", result.error.message);
    return { rows: [], error: "Listing search is unavailable right now." };
  }
  return { rows: result.data ?? [], error: null };
}

const searchArgsSchema = z.object({
  area: z.string().max(80).optional(),
  max_budget: z.coerce.number().min(0).max(1_000_000).optional(),
  max_price: z.coerce.number().min(0).max(1_000_000).optional(),
  room_type: z.string().max(40).optional(),
  type: z.string().max(40).optional(),
  food: z.string().max(20).optional(),
  gender_preference: z.string().max(20).optional(),
});

/** Models sometimes echo a database type like "Private room"; map it back. */
function normalizeRoomType(value: unknown): ConciergeProfile["room_type"] {
  if (typeof value !== "string") return undefined;
  const text = value.trim().toLowerCase();
  if (!text) return undefined;
  if (/\bpg\b|paying guest|hostel/.test(text)) return "PG";
  if (/flat|studio|apartment/.test(text)) return "flat";
  if (/room|shared|private|sharing/.test(text)) return "room";
  return undefined;
}

function toListing(row: PropertyRow): ConciergeListing {
  return {
    id: row.id,
    name: row.name,
    area: row.location,
    type: row.type,
    rent: Math.max(0, Math.round(row.rent)),
    deposit: Math.max(0, Math.round(row.deposit)),
    food: Boolean(row.food),
  };
}

function rememberTrustInput(ctx: ToolContext, row: Record<string, unknown>) {
  const id = String(row["id"] ?? "");
  if (!id) return;
  const existing = ctx.trustInputs.get(id);
  const images = row["property_images"];
  const next: TrustListingInput = {
    id,
    name: typeof row["name"] === "string" ? row["name"] : (existing?.name ?? ""),
    location: typeof row["location"] === "string" ? row["location"] : (existing?.location ?? ""),
    type: typeof row["type"] === "string" ? row["type"] : (existing?.type ?? ""),
    rent: typeof row["rent"] === "number" ? row["rent"] : (existing?.rent ?? 0),
    deposit: typeof row["deposit"] === "number" ? row["deposit"] : (existing?.deposit ?? 0),
  };
  const ownerId = typeof row["owner_id"] === "string" ? row["owner_id"] : existing?.owner_id;
  if (ownerId) next.owner_id = ownerId;
  const description = typeof row["description"] === "string" ? row["description"] : existing?.description;
  if (description !== undefined) next.description = description;
  const amenities = Array.isArray(row["amenities"]) ? (row["amenities"] as string[]) : existing?.amenities;
  if (amenities !== undefined) next.amenities = amenities;
  next.latitude = typeof row["latitude"] === "number" ? row["latitude"] : (row["latitude"] === null ? null : existing?.latitude ?? null);
  next.longitude = typeof row["longitude"] === "number" ? row["longitude"] : (row["longitude"] === null ? null : existing?.longitude ?? null);
  const availableBeds = typeof row["available_beds"] === "number" ? row["available_beds"] : existing?.available_beds;
  if (availableBeds !== undefined) next.available_beds = availableBeds;
  next.available_from = typeof row["available_from"] === "string" ? row["available_from"] : (row["available_from"] === null ? null : existing?.available_from ?? null);
  const status = typeof row["status"] === "string" ? row["status"] : existing?.status;
  if (status !== undefined) next.status = status;
  next.updated_at = typeof row["updated_at"] === "string" ? row["updated_at"] : (row["updated_at"] === null ? null : existing?.updated_at ?? null);
  next.created_at = typeof row["created_at"] === "string" ? row["created_at"] : (row["created_at"] === null ? null : existing?.created_at ?? null);
  const photoCount = Array.isArray(images) ? images.length : existing?.photo_count;
  if (photoCount !== undefined) next.photo_count = photoCount;
  ctx.trustInputs.set(id, next);
}

async function searchListings(args: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const parsed = searchArgsSchema.safeParse(args ?? {});
  const input = parsed.success ? parsed.data : {};
  const area = sanitizeTerm(input.area ?? ctx.profile.area_or_landmark ?? "");
  const budget = input.max_budget ?? input.max_price ?? ctx.profile.budget_max;
  const roomType =
    normalizeRoomType(input.room_type) ??
    normalizeRoomType(input.type) ??
    ctx.profile.room_type;
  const types = propertyTypesFor(roomType);
  const label = `Searching approved rooms near ${area || "NMITD"}`;

  try {
    const primary = await fetchListings({ area, maxBudget: budget, types }, 8);
    if (primary.error) {
      return {
        response: { ok: false, error: primary.error, listings: [] },
        step: step("search_listings", label, "failed", primary.error),
      };
    }

    if (primary.rows.length > 0) {
      for (const row of primary.rows) {
        ctx.listings.set(row.id, toListing(row));
        rememberTrustInput(ctx, row as unknown as Record<string, unknown>);
        touch(ctx, "search_listings", row.id);
      }
      const listings = primary.rows.map((row) => ({
        ...toListing(row),
        ac: row.ac,
        furnished: row.furnished,
        amenities: row.amenities.slice(0, 6),
        available_from: row.available_from ?? "not recorded",
        available_beds: row.available_beds,
      }));
      return {
        response: {
          ok: true,
          count: listings.length,
          listings,
          notes: [
            "Listings only record whether food is offered, not veg/non-veg.",
            "Listings do not record gender preference; never claim gender-specific availability.",
            "Only approved listings are returned.",
          ],
        },
        step: step(
          "search_listings",
          label,
          "done",
          `Found ${listings.length} approved listing${listings.length === 1 ? "" : "s"} within ${formatRupees(budget)}.`,
        ),
      };
    }

    // Nothing matched. Look for honest "what to relax" data without inventing anything.
    const withoutBudget = await fetchListings({ area, types }, 3);
    const withoutType =
      types.length > 0 ? await fetchListings({ area, maxBudget: budget }, 3) : { rows: [], error: null };
    const withoutArea = await fetchListings({ types, maxBudget: budget }, 3);
    const cheapest = withoutBudget.rows[0];
    const elsewhere = withoutArea.rows[0];
    const anyType = withoutType.rows[0];
    const suggestions: string[] = [];
    if (cheapest && cheapest.rent > budget) {
      suggestions.push(
        `Try raising your budget to about ${formatRupees(cheapest.rent)} — the cheapest approved stay near ${area || "NMITD"}.`,
      );
    }
    if (anyType) {
      suggestions.push(`Try any room type: ${anyType.name} in ${anyType.location} fits your budget.`);
    }
    if (elsewhere) {
      suggestions.push(
        `Try a nearby area: ${elsewhere.name} in ${elsewhere.location} is within your budget.`,
      );
    }
    if (!suggestions.length) {
      suggestions.push(
        "Try a wider area or a higher budget. No approved listing matched these filters.",
      );
    }
    ctx.searchSuggestions = suggestions.slice(0, 4);
    return {
      response: {
        ok: true,
        count: 0,
        listings: [],
        suggestions,
        note: "No approved listing matched all filters. Do not invent listings.",
      },
      step: step(
        "search_listings",
        label,
        "done",
        "No approved listing matched every filter; collected suggestions to relax.",
      ),
    };
  } catch (error) {
    console.error("[concierge] search error", error instanceof Error ? error.message : "unknown");
    const message = "Listing search is unavailable right now.";
    return {
      response: { ok: false, error: message, listings: [] },
      step: step("search_listings", label, "failed", message),
    };
  }
}

const listingIdSchema = z.object({ listing_id: z.string().uuid() });

async function getListingDetails(args: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const parsed = listingIdSchema.safeParse(args);
  if (!parsed.success) {
    return {
      response: { ok: false, error: "A valid listing id is required." },
      step: step("get_listing_details", CONCIERGE_TOOL_LABELS.get_listing_details, "failed"),
    };
  }
  const id = parsed.data.listing_id;
  try {
    const { publicClient } = await import("./public-client.server");
    const result = await publicClient()
      .from("properties")
      .select(detailSelect)
      .eq("id", id)
      .eq("status", "approved")
      .maybeSingle();
    if (result.error || !result.data) {
      return {
        response: { ok: false, error: "That approved listing could not be found." },
        step: step("get_listing_details", "Opening listing details", "failed", "Listing not found."),
      };
    }
    const row = result.data as DetailRow;
    const listing = toListing(row);
    ctx.listings.set(id, listing);
    rememberTrustInput(ctx, row as unknown as Record<string, unknown>);
    touch(ctx, "get_listing_details", id);
    return {
      response: {
        ok: true,
        listing: {
          ...listing,
          ac: row.ac,
          furnished: row.furnished,
          amenities: row.amenities,
          available_from: row.available_from ?? "not recorded",
          available_beds: row.available_beds,
          description: clampText(row.description || "No description provided.", 600),
          rules: clampText(row.rules || "No house rules provided.", 400),
        },
        note: "Owner contact details are not available to this tool and must never be requested.",
      },
      step: step(
        "get_listing_details",
        `Opening details for ${listing.name}`,
        "done",
        `Checked rules, amenities and availability in ${listing.area}.`,
      ),
    };
  } catch (error) {
    console.error(
      "[concierge] detail error",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      response: { ok: false, error: "Listing details are unavailable right now." },
      step: step("get_listing_details", "Opening listing details", "failed"),
    };
  }
}

async function loadCosts(
  listingId: string,
): Promise<{ property: PropertyRow | null; costs: PropertyCosts | null }> {
  const { publicClient } = await import("./public-client.server");
  const client = publicClient();
  const property = await client
    .from("properties")
    .select("id,name,rent,deposit,location,type,food,ac,furnished,amenities")
    .eq("id", listingId)
    .eq("status", "approved")
    .maybeSingle();
  if (property.error || !property.data) return { property: null, costs: null };
  const row = property.data as PropertyRow;
  const costRow = await client
    .from("property_costs")
    .select("*")
    .eq("property_id", listingId)
    .maybeSingle();
  const costs =
    costRow.error || !costRow.data
      ? createFallbackPropertyCosts({
          id: row.id,
          rent: row.rent,
          deposit: row.deposit,
          food: row.food,
        })
      : normalizePropertyCosts(costRow.data);
  return { property: row, costs };
}

const costArgsSchema = z.object({
  listing_id: z.string().uuid(),
  food_included: z.boolean().optional(),
  commute_mode: z.enum(commuteModeValues).optional(),
});

/** Uses a travel mode the student mentioned, otherwise a realistic bus default. */
function guessCommuteMode(notes: string | undefined): CommuteMode {
  const text = (notes ?? "").toLowerCase();
  if (/metro|train/.test(text)) return "metro";
  if (/bus/.test(text)) return "bus";
  if (/bike|scooter|cycle/.test(text)) return "bike";
  if (/auto|rickshaw/.test(text)) return "auto";
  if (/walk|walking/.test(text)) return "walk";
  return "bus";
}

function pickFoodPlan(costs: PropertyCosts, profile: ConciergeProfile): string {
  if (costs.food_mode !== "optional") return "none";
  const plans = costs.food_plans;
  if (!plans.length) return "none";
  if (profile.food === "veg") {
    const veg = plans.find(
      (plan) => /veg|vegetarian/i.test(plan.name) && !/non[\s-]?veg|nonveg/i.test(plan.name),
    );
    if (veg) return veg.name;
  }
  return plans[0]?.name ?? "none";
}

function summarizeCost(
  listing: ConciergeListing,
  costs: PropertyCosts,
  result: CostResult,
  foodIncluded: boolean,
  commuteMode: string,
): CostSummary {
  const distance = costs.distance_to_campus_km;
  const commuteCost = result.monthlyBreakdown.find((item) => item.key === "commute")?.amount ?? 0;
  return {
    listing_id: listing.id,
    listing_name: listing.name,
    listed_rent: result.listedRent,
    monthly_total: result.monthlyTotal,
    effective_monthly_cost: result.effectiveMonthlyCost,
    one_time_total: result.oneTimeTotal,
    locked_in_deposit: result.lockedInDeposit,
    stay_duration_months: result.stayDurationMonths,
    breakdown: result.monthlyBreakdown
      .filter((item) => item.amount > 0 || !item.included)
      .map((item) => ({
        label: item.label,
        amount: item.amount,
        note: item.note,
        included: item.included,
      })),
    one_time_costs: result.oneTimeCosts.map((item) => ({
      label: item.label,
      amount: item.amount,
      note: item.note,
    })),
    low_confidence: result.lowConfidence,
    low_confidence_reasons: result.lowConfidenceReasons,
    food_included: foodIncluded || costs.food_mode === "included",
    food_mode: costs.food_mode,
    distance_km: distance,
    commute_mode: commuteMode,
    commute_cost: commuteCost,
  };
}

async function calculateTrueCost(args: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const parsed = costArgsSchema.safeParse(args);
  if (!parsed.success) {
    return {
      response: { ok: false, error: "A valid listing id is required." },
      step: step("calculate_true_cost", CONCIERGE_TOOL_LABELS.calculate_true_cost, "failed"),
    };
  }
  try {
    const { property, costs } = await loadCosts(parsed.data.listing_id);
    if (!property || !costs) {
      return {
        response: { ok: false, error: "That approved listing could not be found." },
        step: step("calculate_true_cost", "Calculating real monthly cost", "failed"),
      };
    }
    const listing = toListing(property);
    ctx.listings.set(listing.id, listing);
    const mode: CommuteMode = parsed.data.commute_mode ?? guessCommuteMode(ctx.profile.notes);
    const foodIncluded = parsed.data.food_included ?? listing.food;
    const result = calculateActualCost(costs, {
      commuteMode: mode,
      foodPlan: pickFoodPlan(costs, ctx.profile),
      includeDepositAsCost: true,
    });
    const summary = summarizeCost(listing, costs, result, foodIncluded, mode);
    ctx.costs.set(listing.id, summary);
    touch(ctx, "calculate_true_cost", listing.id);
    return {
      response: {
        ok: true,
        listing_id: listing.id,
        listing_name: listing.name,
        commute_mode: mode,
        listed_rent: summary.listed_rent,
        monthly_total: summary.monthly_total,
        effective_monthly_cost: summary.effective_monthly_cost,
        one_time_total: summary.one_time_total,
        locked_in_deposit: summary.locked_in_deposit,
        stay_duration_months: summary.stay_duration_months,
        monthly_breakdown: summary.breakdown,
        one_time_costs: summary.one_time_costs,
        cost_data_complete: !costs.isIncomplete,
        notes: summary.low_confidence_reasons,
        disclaimer:
          "Owner-provided estimate. Deposit is spread across the stay when refundable. Confirm every line before paying.",
      },
      step: step(
        "calculate_true_cost",
        `Calculating real monthly cost for ${listing.name}`,
        "done",
        `${formatRupees(summary.effective_monthly_cost)}/month including utilities, food and travel.`,
      ),
    };
  } catch (error) {
    console.error(
      "[concierge] cost error",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      response: { ok: false, error: "The cost calculator is unavailable right now." },
      step: step("calculate_true_cost", "Calculating real monthly cost", "failed"),
    };
  }
}

async function estimateCommute(args: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const parsed = listingIdSchema.safeParse(args);
  if (!parsed.success) {
    return {
      response: { ok: false, error: "A valid listing id is required.", status: "unknown" },
      step: step("estimate_commute", CONCIERGE_TOOL_LABELS.estimate_commute, "failed"),
    };
  }
  const id = parsed.data.listing_id;
  try {
    const { property, costs } = await loadCosts(id);
    if (!property || !costs) {
      return {
        response: { ok: false, error: "That approved listing could not be found.", status: "unknown" },
        step: step("estimate_commute", "Checking commute", "failed"),
      };
    }
    const listing = toListing(property);
    ctx.listings.set(id, listing);
    touch(ctx, "estimate_commute", id);
    if (!(costs.distance_to_campus_km > 0)) {
      return {
        response: {
          ok: true,
          status: "unknown",
          listing_id: id,
          distance_km: null,
          walk_time_minutes: null,
          message:
            "This listing does not record distance or walk time. Say the commute is unknown instead of guessing.",
        },
        step: step(
          "estimate_commute",
          `Checking commute for ${listing.name}`,
          "skipped",
          "Distance is not recorded for this listing; reported as unknown.",
        ),
      };
    }
    const distance = costs.distance_to_campus_km;
    const bus = calculateActualCost(costs, {
      commuteMode: "bus",
      commuteDaysPerMonth: COMMUTE_DAYS_RANGE.default,
    });
    const busCost = bus.monthlyBreakdown.find((item) => item.key === "commute")?.amount ?? 0;
    return {
      response: {
        ok: true,
        status: "known",
        listing_id: id,
        distance_km: distance,
        walk_time_minutes: null,
        bus_monthly_cost: busCost,
        note:
          "Distance comes from owner-provided cost data. Walk time is not recorded, so do not invent minutes.",
        bus_rate: COMMUTE_MODE_CONFIG.bus.description,
      },
      step: step(
        "estimate_commute",
        `Checking commute for ${listing.name}`,
        "done",
        `${distance} km from campus by the owner's recorded distance.`,
      ),
    };
  } catch (error) {
    console.error(
      "[concierge] commute error",
      error instanceof Error ? error.message : "unknown",
    );
    return {
      response: { ok: false, status: "unknown", error: "Commute data is unavailable right now." },
      step: step("estimate_commute", "Checking commute", "failed"),
    };
  }
}

type DiscoveredStudent = Database["public"]["Functions"]["discover_students"]["Returns"][number];

function words(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2);
}

async function findRoommateMatches(_args: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  try {
    const result = await ctx.supabase.rpc("discover_students");
    if (result.error) {
      ctx.roommatesAvailable = false;
      return {
        response: {
          ok: true,
          available: false,
          skipped: true,
          reason: "Roommate profiles are not available right now.",
          matches: [],
        },
        step: step(
          "find_roommate_matches",
          "Finding roommate matches",
          "skipped",
          "Roommate profile data is not available, so this step was skipped.",
        ),
      };
    }
    const rows = (result.data ?? []) as DiscoveredStudent[];
    const areaWords = words(ctx.profile.area_or_landmark ?? "");
    const scored = rows
      .filter((row) => row.user_id !== ctx.userId)
      .map((row) => {
        const hasBudget = row.budget_min > 0 || row.budget_max > 0;
        const budgetOverlap = hasBudget && row.budget_min <= ctx.profile.budget_max;
        const location = row.preferred_location ?? "";
        const locationMatch =
          areaWords.length === 0 ||
          areaWords.some((word) => location.toLowerCase().includes(word));
        const foodMatch =
          ctx.profile.food === "any" ||
          !row.food ||
          row.food === "No preference" ||
          (ctx.profile.food === "veg" && /veg|vegetarian/i.test(row.food)) ||
          (ctx.profile.food === "non-veg" && /non[\s-]?veg/i.test(row.food));
        const score =
          (budgetOverlap ? 3 : 0) +
          (locationMatch ? 2 : 0) +
          (foodMatch ? 1 : 0) +
          (row.sleep_schedule ? 1 : 0);
        return { row, score };
      })
      .filter(({ row, score }) => score > 0 || (!row.food && !row.preferred_location))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    ctx.roommatesAvailable = true;
    ctx.roommates = scored.map(({ row }) => {
      const habits = [
        row.food,
        row.sleep_schedule,
        row.lifestyle,
        row.sharing,
        row.academic_year ? `${row.academic_year} year` : "",
      ]
        .map((habit) => (habit ?? "").trim())
        .filter(Boolean)
        .slice(0, 5);
      return {
        first_name: firstWord(row.full_name ?? ""),
        ...(row.course ? { course: clampText(row.course, 80) } : {}),
        ...(row.academic_year ? { year: clampText(row.academic_year, 40) } : {}),
        habits,
        budget_range:
          row.budget_min > 0 || row.budget_max > 0
            ? `${formatRupees(row.budget_min)}–${formatRupees(row.budget_max)}`
            : "Budget not shared",
      };
    });

    return {
      response: {
        ok: true,
        available: true,
        matches: ctx.roommates,
        privacy:
          "Only first name, course/year, habit tags and budget range are exposed. Never request email or phone numbers.",
      },
      step: step(
        "find_roommate_matches",
        "Finding roommate matches",
        "done",
        ctx.roommates.length
          ? `${ctx.roommates.length} public profile${ctx.roommates.length === 1 ? "" : "s"} share or overlap your budget.`
          : "No discoverable roommate profiles matched this plan.",
      ),
    };
  } catch (error) {
    console.error(
      "[concierge] roommate error",
      error instanceof Error ? error.message : "unknown",
    );
    ctx.roommatesAvailable = false;
    return {
      response: {
        ok: true,
        available: false,
        skipped: true,
        reason: "Roommate matching is unavailable right now.",
        matches: [],
      },
      step: step(
        "find_roommate_matches",
        "Finding roommate matches",
        "skipped",
        "Roommate data could not be read, so this step was skipped.",
      ),
    };
  }
}

function draftMessage(
  listing: ConciergeListing,
  profile: ConciergeProfile,
  tone: string,
): { message: string; language: string } {
  const language = detectLanguage(profile.notes);
  const female = profile.gender_preference === "female";
  const male = profile.gender_preference === "male";
  const greeting =
    tone === "formal"
      ? { en: "Dear Sir/Madam,", hi: "आदरणीय महोदय/महोदया,", mr: "आदरणीय महोदय/महोदया," }[language]
      : tone === "friendly"
        ? { en: "Hi there,", hi: "नमस्ते,", mr: "नमस्कार," }[language]
        : { en: "Hello,", hi: "नमस्ते,", mr: "नमस्कार," }[language];
  const date = friendlyDate(profile.move_in_date);
  const ask: string[] = [];

  if (language === "en") {
    ask.push(
      "what is included in the monthly rent (water, electricity and Wi-Fi)",
      "whether food is available and its monthly charge",
      "the deposit amount and refund conditions",
      "the curfew and guest rules",
    );
    return {
      language,
      message: [
        greeting,
        "",
        `I'm a student looking for a place near NMITD. I saw ${listing.name} in ${listing.area} listed at ${formatRupees(listing.rent)} per month.`,
        `Is it available${date ? ` from ${date}` : " for the upcoming term"}?`,
        "",
        "Could you please confirm:",
        ...ask.map((item) => `- ${item}`),
        "",
        "I would like to visit before deciding. Thank you.",
      ].join("\n"),
    };
  }

  if (language === "hi") {
    const pronoun = female ? "रही हूँ" : male ? "रहा हूँ" : "रहा/रही हूँ";
    return {
      language,
      message: [
        greeting,
        "",
        `मैं NMITD के पास कमरा ढूंढ ${pronoun}। मुझे ${listing.name} (${listing.area}) दिखा, जिसका किराया ${formatRupees(listing.rent)} प्रति माह है।`,
        `क्या यह ${date ? `${date} से` : "अगले सेमेस्टर के लिए"} उपलब्ध है?`,
        "",
        "कृपया बताइए:",
        "- किराए में पानी, बिजली और वाई-फाई शामिल है या नहीं",
        "- खाना उपलब्ध है या नहीं और उसका मासिक शुल्क",
        "- डिपॉज़िट और वापसी की शर्तें",
        "- कर्फ्यू और मेहमानों के नियम",
        "",
        "मैं भुगतान से पहले कमरा देखना चाहूँगा/चाहूँगी। धन्यवाद।",
      ].join("\n"),
    };
  }

  return {
    language,
    message: [
      greeting,
      "",
      `मी NMITD जवळ खोली शोधत आहे. मला ${listing.name} (${listing.area}) दिसली, भाडे ${formatRupees(listing.rent)} प्रति महिना आहे.`,
      `ती ${date ? `${date} पासून` : "पुढील सेमिस्टरसाठी"} उपलब्ध आहे का?`,
      "",
      "कृपया सांगा:",
      "- भाड्यात पाणी, वीज आणि वाय-फाय समाविष्ट आहे का",
      "- जेवण उपलब्ध आहे का आणि त्याचे मासिक शुल्क",
      "- डिपॉझिट आणि परताव्याच्या अटी",
      "- कर्फ्यू आणि पाहुण्यांचे नियम",
      "",
      "मी पैसे देण्यापूर्वी खोली पाहण्यास इच्छुक आहे. धन्यवाद.",
    ].join("\n"),
  };
}

const draftArgsSchema = z.object({
  listing_id: z.string().uuid(),
  tone: z.enum(["polite", "friendly", "formal"]).optional(),
});

async function draftEnquiry(args: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const parsed = draftArgsSchema.safeParse(args);
  if (!parsed.success) {
    return {
      response: { ok: false, error: "A valid listing id is required." },
      step: step("draft_enquiry", CONCIERGE_TOOL_LABELS.draft_enquiry, "failed"),
    };
  }
  const id = parsed.data.listing_id;
  const listing = ctx.listings.get(id);
  if (!listing) {
    return {
      response: {
        ok: false,
        error: "Run search_listings or get_listing_details before drafting an enquiry.",
      },
      step: step("draft_enquiry", "Writing your enquiry drafts", "failed"),
    };
  }
  const tone = parsed.data.tone ?? "polite";
  const draft = draftMessage(listing, ctx.profile, tone);
  ctx.drafts.set(id, { listing_id: id, message: draft.message, language: draft.language });
  touch(ctx, "draft_enquiry", id);
  return {
    response: {
      ok: true,
      listing_id: id,
      language: draft.language,
      tone,
      message: draft.message,
      note: "Draft only. The student must review, edit and confirm before anything is sent.",
    },
    step: step(
      "draft_enquiry",
      `Writing an enquiry draft for ${listing.name}`,
      "done",
      `Drafted a ${draft.language.toUpperCase()} message. Nothing is sent until the student confirms.`,
    ),
  };
}

const checklistArgsSchema = z.object({ listing_id: z.string().uuid() });

function buildChecklist(listing: ConciergeListing, profile: ConciergeProfile): ConciergeChecklist {
  const curfew = profile.curfew_time
    ? `Confirm the curfew rules against your preferred ${profile.curfew_time} time.`
    : "Confirm the curfew, gate timings and guest rules.";
  return {
    visit_day: [
      "Confirm the exact address and visit in daylight with a friend if possible.",
      "Ask to see the actual room or bed you will get, not a different showroom room.",
      `Check water supply and timing, power backup and Wi-Fi speed.`,
      curfew,
      "Ask what is included in the rent and what is billed separately.",
      "Check the bathroom, ventilation, damp patches and noise at study hours.",
      `Note the real door-to-campus travel time during class hours.`,
      ...(listing.food
        ? ["Taste the food or ask for the weekly mess menu, including veg options."]
        : ["Ask where students usually eat and what a monthly mess would cost."]),
    ],
    before_you_pay: [
      "Verify the owner's identity and ownership or authorisation proof.",
      "Ask for a written rent agreement with notice period, deposit refund and maintenance terms.",
      "Get a receipt for every payment and prefer a bank transfer over cash.",
      "Do not pay a full deposit or advance before visiting and meeting the owner.",
      "Keep the deposit refund conditions in writing, including normal wear and tear.",
      "Confirm that water, electricity, Wi-Fi and food charges match what was promised.",
      "Check the curfew, guest and smoking rules before signing.",
      "Keep copies of chats, the agreement and payment receipts.",
    ],
  };
}

async function buildChecklistTool(args: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const parsed = checklistArgsSchema.safeParse(args);
  const id = parsed.success ? parsed.data.listing_id : undefined;
  const listing = id ? ctx.listings.get(id) : undefined;
  if (!listing) {
    return {
      response: {
        ok: false,
        error: "Choose a listing first so the checklist can be specific.",
      },
      step: step("build_checklist", CONCIERGE_TOOL_LABELS.build_checklist, "failed"),
    };
  }
  const checklist = buildChecklist(listing, ctx.profile);
  ctx.checklists.set(listing.id, { listing_id: listing.id, ...checklist });
  touch(ctx, "build_checklist", listing.id);
  return {
    response: {
      ok: true,
      listing_id: listing.id,
      visit_day: checklist.visit_day,
      before_you_pay: checklist.before_you_pay,
      note: "General safety guidance, not legal or financial advice.",
    },
    step: step(
      "build_checklist",
      `Building checklists for ${listing.name}`,
      "done",
      "Prepared visit-day and before-you-pay safety checks.",
    ),
  };
}

export function conciergeToolDeclarations() {
  return [
    {
      name: "search_listings",
      description:
        "Search approved listings only. Always call this before naming any listing. Returns at most 8 results and honest relaxation suggestions when nothing matches.",
      parameters: {
        type: "object",
        properties: {
          area: { type: "string", description: "Area or landmark near NMITD." },
          max_budget: { type: "number", description: "Maximum monthly rent in INR." },
          room_type: {
            type: "string",
            enum: ["PG", "flat", "room"],
            description: "Broad room type. room covers private and shared rooms.",
          },
          food: {
            type: "string",
            enum: ["veg", "non-veg", "any"],
            description: "Food preference. Listings only record whether food is offered.",
          },
          gender_preference: {
            type: "string",
            enum: ["any", "female", "male"],
            description: "Context only. Listings do not record gender-specific availability.",
          },
        },
      },
    },
    {
      name: "get_listing_details",
      description:
        "Read one approved listing's description, amenities, rules and availability. Never returns owner name, phone or email.",
      parameters: {
        type: "object",
        properties: { listing_id: { type: "string", description: "Listing UUID from a tool result." } },
        required: ["listing_id"],
      },
    },
    {
      name: "calculate_true_cost",
      description:
        "Reuse the app's actual-cost calculator for one listing: rent, deposit spread, utilities, food and travel. Returns a monthly breakdown.",
      parameters: {
        type: "object",
        properties: {
          listing_id: { type: "string" },
          food_included: { type: "boolean" },
          commute_mode: {
            type: "string",
            enum: [...commuteModeValues],
            description: "How the student will travel to campus.",
          },
        },
        required: ["listing_id"],
      },
    },
    {
      name: "estimate_commute",
      description:
        "Read the owner-recorded distance to campus. Returns unknown when no distance is recorded; never invent distances or minutes.",
      parameters: {
        type: "object",
        properties: { listing_id: { type: "string" } },
        required: ["listing_id"],
      },
    },
    {
      name: "find_roommate_matches",
      description:
        "Find public roommate profiles that overlap this plan's budget and area. Returns first name, course/year, habit tags and budget range only. No contact details.",
      parameters: { type: "object", properties: {} },
    },
    {
      name: "draft_enquiry",
      description:
        "Draft a polite enquiry in English, Hindi or Marathi, matching the student's note. Draft only; never sends anything.",
      parameters: {
        type: "object",
        properties: {
          listing_id: { type: "string" },
          tone: { type: "string", enum: ["polite", "friendly", "formal"] },
        },
        required: ["listing_id"],
      },
    },
    {
      name: "build_checklist",
      description:
        "Build a visit-day checklist and a before-you-pay safety checklist for one listing. General safety guidance, not legal advice.",
      parameters: {
        type: "object",
        properties: { listing_id: { type: "string" } },
        required: ["listing_id"],
      },
    },
  ] as const;
}

/** Dispatches one model tool call. Never throws for tool-level mistakes. */
export async function runConciergeTool(
  name: string,
  args: unknown,
  ctx: ToolContext,
): Promise<ToolOutcome> {
  switch (name) {
    case "search_listings":
      return searchListings(args, ctx);
    case "get_listing_details":
      return getListingDetails(args, ctx);
    case "calculate_true_cost":
      return calculateTrueCost(args, ctx);
    case "estimate_commute":
      return estimateCommute(args, ctx);
    case "find_roommate_matches":
      return findRoommateMatches(args, ctx);
    case "draft_enquiry":
      return draftEnquiry(args, ctx);
    case "build_checklist":
      return buildChecklistTool(args, ctx);
    default:
      return {
        response: { ok: false, error: "Unknown tool" },
        step: step("search_listings", "Unknown planning step", "failed"),
      };
  }
}

export { buildChecklist, draftMessage };




