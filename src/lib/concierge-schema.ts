import { z } from "zod";

/**
 * Shared shapes for Move Concierge. This module is safe to import from the
 * browser: it contains only zod schemas and types, no database or model code.
 */

export const CONCIERGE_TOOLS = [
  "search_listings",
  "get_listing_details",
  "calculate_true_cost",
  "estimate_commute",
  "find_roommate_matches",
  "draft_enquiry",
  "build_checklist",
] as const;

export type ConciergeToolName = (typeof CONCIERGE_TOOLS)[number];

export const CONCIERGE_TOOL_LABELS: Record<ConciergeToolName, string> = {
  search_listings: "Searching approved rooms",
  get_listing_details: "Opening listing details",
  calculate_true_cost: "Calculating real monthly cost",
  estimate_commute: "Checking commute",
  find_roommate_matches: "Finding roommate matches",
  draft_enquiry: "Writing your enquiry drafts",
  build_checklist: "Building your checklists",
};

export const roomTypeValues = ["PG", "flat", "room"] as const;
export const foodPreferenceValues = ["veg", "non-veg", "any"] as const;
export const genderPreferenceValues = ["any", "female", "male"] as const;
export const commuteModeValues = ["walk", "bus", "bike", "auto", "metro"] as const;
export const enquiryToneValues = ["polite", "friendly", "formal"] as const;

export type CommuteModeValue = (typeof commuteModeValues)[number];

export const conciergeProfileSchema = z
  .object({
    area_or_landmark: z.string().trim().max(80).optional(),
    budget_max: z.number().min(1000).max(200_000),
    room_type: z.enum(roomTypeValues).optional(),
    gender_preference: z.enum(genderPreferenceValues).optional(),
    food: z.enum(foodPreferenceValues),
    curfew_time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a 24-hour time such as 22:30")
      .optional(),
    move_in_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date such as 2026-08-01")
      .optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .strict();

export type ConciergeProfile = z.infer<typeof conciergeProfileSchema>;

export const planStepSchema = z
  .object({
    tool: z.enum(CONCIERGE_TOOLS),
    label: z.string().trim().min(1).max(160),
    status: z.enum(["done", "skipped", "failed"]),
    detail: z.string().trim().max(280).optional(),
  })
  .strict();

export type PlanStep = z.infer<typeof planStepSchema>;

/**
 * Model output is untrusted and often slightly off-spec, so the input schemas
 * below coerce and strip instead of rejecting a usable answer. The final plan
 * schema is strict because the server builds that object itself.
 */
function textList(maxItems: number, maxLength: number, minItems = 0) {
  return z.preprocess(
    (value) => {
      if (typeof value === "string") {
        return value
          .split(/\n|;|\u2022/g)
          .map((item) => item.trim())
          .filter(Boolean);
      }
      if (Array.isArray(value)) {
        return value
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean);
      }
      return value;
    },
    z.array(z.string().min(1).max(maxLength)).min(minItems).max(maxItems),
  );
}

const whyPointSchema = z.string().trim().min(1).max(240);
const warningSchema = z.string().trim().min(1).max(200);

const modelPickSchema = z.object({
  listing_id: z.string().uuid(),
  rank: z.coerce.number().int().min(1).max(20).default(1),
  why: textList(3, 240, 1),
  monthly_cost: z.coerce.number().min(0).max(1_000_000).default(0),
  commute: z.string().trim().max(200).default(""),
  warnings: textList(6, 200),
});

export const modelRoommateSchema = z.object({
  first_name: z.string().trim().min(1).max(60),
  course: z.string().trim().max(80).optional(),
  year: z.string().trim().max(40).optional(),
  habits: textList(8, 60),
  budget_range: z.string().trim().min(1).max(80),
});

export type RoommateSuggestion = z.infer<typeof modelRoommateSchema>;

export const modelDraftSchema = z.object({
  listing_id: z.string().uuid(),
  message: z.string().trim().min(1).max(900),
});

const checklistSchema = z
  .object({
    visit_day: z.array(z.string().trim().min(1).max(240)).min(1).max(14),
    before_you_pay: z.array(z.string().trim().min(1).max(240)).min(1).max(14),
  })
  .strict();

export type ConciergeChecklist = z.infer<typeof checklistSchema>;

/** What the model is allowed to return. Trusted fields are added by the server. */
export const conciergeModelPlanSchema = z.object({
  summary: z.string().trim().min(1).max(1200),
  top_picks: z.array(modelPickSchema).max(5).default([]),
  roommates: z.array(modelRoommateSchema).max(4).optional(),
  drafts: z.array(modelDraftSchema).max(5).optional(),
  suggestions: textList(4, 180).optional(),
  disclaimers: textList(6, 200).optional(),
});

export type ConciergeModelPlan = z.infer<typeof conciergeModelPlanSchema>;

export const conciergeListingSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().max(200),
    area: z.string().max(200),
    type: z.string().max(80),
    rent: z.number().min(0),
    deposit: z.number().min(0),
    food: z.boolean(),
  })
  .strict();

export type ConciergeListing = z.infer<typeof conciergeListingSchema>;

const costLineSchema = z
  .object({
    label: z.string().max(120),
    amount: z.number().min(0),
    note: z.string().max(200),
    included: z.boolean(),
  })
  .strict();

export const conciergePickSchema = z
  .object({
    listing_id: z.string().uuid(),
    rank: z.number().int().min(1).max(20),
    why: z.array(whyPointSchema).min(1).max(3),
    monthly_cost: z.number().min(0).max(1_000_000),
    commute: z.string().trim().max(200),
    warnings: z.array(warningSchema).max(6),
    listing: conciergeListingSchema,
    cost_breakdown: z.array(costLineSchema).max(12),
    based_on: z.array(z.string().trim().min(1).max(160)).max(8),
  })
  .strict();

export type ConciergePick = z.infer<typeof conciergePickSchema>;

export const conciergePlanSchema = z
  .object({
    summary: z.string().trim().min(1).max(900),
    steps: z.array(planStepSchema).max(16),
    top_picks: z.array(conciergePickSchema).max(5),
    roommates: z.array(modelRoommateSchema).max(4).optional(),
    drafts: z.array(modelDraftSchema).max(5),
    checklist: checklistSchema,
    suggestions: z.array(z.string().trim().min(1).max(180)).max(4).optional(),
    disclaimers: z.array(z.string().trim().min(1).max(200)).min(1).max(6),
  })
  .strict();

export type ConciergePlan = z.infer<typeof conciergePlanSchema>;

export type ConciergeResponse =
  | { status: "ok"; plan: ConciergePlan }
  | { status: "not_configured"; message: string };

export const CONCIERGE_AI_DISCLAIMER =
  "AI can make mistakes. Verify details and visit before paying.";

export const CONCIERGE_FOOTER_LINE =
  "Drafts only. Nothing is sent until you confirm. AI can make mistakes.";

export const CONCIERGE_MISSING_KEY_MESSAGE =
  "Move Concierge isn't configured on this machine. Add LLM_API_KEY to your .env and restart the app.";

export const CONCIERGE_RATE_LIMIT_MESSAGE =
  "You've built 3 plans in the last 10 minutes. Please wait a few minutes and try again.";

export const CONCIERGE_BUSY_MESSAGE =
  "A plan is already being built for you. Please wait for it to finish.";

export const CONCIERGE_GENERIC_ERROR =
  "Move Concierge couldn't finish your plan. Please try again in a moment.";
