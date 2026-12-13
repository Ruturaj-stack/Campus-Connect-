import { z } from "zod";
import { propertyTypes } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";
import type { ChatListing } from "./chat-listing";

/** Gemini function declarations for CampusBot's read-only tools. */
export const TOOL_DECLARATIONS = [
  {
    name: "search_listings",
    description: `Search approved ${BRAND_NAME} listings near NMITD for rooms, PGs, flats, rent or availability. Returns at most 5 listings with id, title, rent, area and highlights. Listings do not record gender preference.`,
    parameters: {
      type: "object",
      properties: {
        area: {
          type: "string",
          description: "Area or landmark near NMITD, for example Shelar Nagar or Dombivli East.",
        },
        type: { type: "string", enum: propertyTypes, description: "Property type." },
        max_price: { type: "number", description: "Maximum monthly rent in INR." },
        gender_preference: {
          type: "string",
          enum: ["any", "female", "male"],
          description: "Context only. Never claim gender-specific availability.",
        },
        amenities: {
          type: "array",
          items: { type: "string" },
          description: "Desired amenities such as food, AC, furnished, Wi-Fi or laundry.",
        },
      },
    },
  },
  {
    name: "get_platform_help",
    description:
      "Fixed answers about how to post a listing, save or compare listings, contact an owner, find a roommate, or stay safe before paying.",
    parameters: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          description:
            "One of: how to post a listing, how to save or compare listings, how to contact an owner, how to find a roommate, safety tips before paying.",
        },
      },
      required: ["topic"],
    },
  },
] as const;

const HELP: Record<string, string> = {
  post: "Sign in with an owner account, open Dashboard, choose Your properties, then Add property. Add rent, deposit, amenities and real photos, then submit. It appears publicly after institution review.",
  save: "Tap the heart on any listing to save it. On a listing page use Compare to add up to 3 stays. Find saved homes and comparisons in your Dashboard.",
  contact: `Open the listing and use the enquiry box under Message the owner. Your message reaches the owner through ${BRAND_NAME}; your contact details stay private until you choose to share them.`,
  roommate:
    "Open Find roommates to meet verified students from your institution. Compare budget, food, sleep schedule and lifestyle, then send a request. You can also share a room from your Dashboard.",
  safety:
    "Visit the room in person before paying. Never pay a deposit before seeing the place and meeting the owner. Verify the address, ask for a receipt and a written rent agreement, and avoid urgent or cash-only payment requests. Report suspicious listings to moderators.",
};

const HELP_MATCHERS: Array<[RegExp, string]> = [
  [/post|list|add property/, "post"],
  [/save|compare|shortlist/, "save"],
  [/contact|owner|enquir|message/, "contact"],
  [/roommate|flatmate|sharing/, "roommate"],
  [/safety|safe|pay|deposit|scam/, "safety"],
];

function platformHelp(topic: string) {
  const key = HELP_MATCHERS.find(([pattern]) => pattern.test(topic.toLowerCase()))?.[1] ?? "";
  return {
    topic,
    answer:
      HELP[key] ??
      "I can help with posting a listing, saving or comparing stays, contacting an owner, finding a roommate, or safety before paying.",
  };
}

const listingQuery = z.object({
  area: z.string().max(120).optional(),
  type: z.string().max(40).optional(),
  max_price: z.number().min(0).max(1_000_000).optional(),
  amenities: z.array(z.string().max(40)).max(8).optional(),
});
type ListingQuery = z.infer<typeof listingQuery>;

const compact = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

async function searchListings(input: ListingQuery) {
  const { publicClient } = await import("./public-client.server");
  const wants = (input.amenities ?? []).map(compact).filter(Boolean);
  const has = (pattern: RegExp) => wants.some((item) => pattern.test(item));

  let query = publicClient()
    .from("properties")
    .select("id,name,rent,location,type,amenities,food,ac,furnished")
    .eq("status", "approved")
    .order("rent", { ascending: true })
    .limit(25);
  const area = (input.area ?? "").replace(/[%_(),.\\"']/g, " ").trim();
  if (area) query = query.ilike("location", `%${area}%`);
  if (input.type && propertyTypes.includes(input.type)) query = query.eq("type", input.type);
  if (input.max_price && input.max_price > 0) query = query.lte("rent", input.max_price);
  if (has(/food|meal|mess|canteen/)) query = query.eq("food", true);
  if (has(/ac|aircondition/)) query = query.eq("ac", true);
  if (has(/furnish|furniture/)) query = query.eq("furnished", true);

  const { data, error } = await query;
  if (error) {
    console.error("[chat] listing search failed", error.message);
    throw new Error("CampusBot couldn't search listings right now. Please try again.");
  }

  const matches = (row: (typeof data)[number], want: string) =>
    /food|meal|mess|canteen/.test(want)
      ? row.food
      : /ac|aircondition/.test(want)
        ? row.ac
        : /furnish|furniture/.test(want)
          ? row.furnished
          : row.amenities.some((item) => compact(item).includes(want));

  const listings: ChatListing[] = (data ?? [])
    .filter((row) => wants.every((want) => matches(row, want)))
    .slice(0, 5)
    .map((row) => ({
      id: row.id,
      title: row.name,
      price: row.rent,
      area: row.location,
      type: row.type,
      highlights:
        [
          row.food ? "Food" : "",
          row.ac ? "AC" : "",
          row.furnished ? "Furnished" : "",
          ...row.amenities,
        ]
          .filter(Boolean)
          .slice(0, 4)
          .join(" · ") || "See the listing for details",
    }));
  return { found: listings.length, listings };
}

export async function runTool(name: string, args: unknown) {
  if (name === "search_listings") {
    const parsed = listingQuery.safeParse(args);
    const result = await searchListings(parsed.success ? parsed.data : {});
    return { response: { ...result }, listings: result.listings };
  }
  if (name === "get_platform_help") {
    const parsed = z.object({ topic: z.string().max(120) }).safeParse(args);
    return {
      response: { ...platformHelp(parsed.success ? parsed.data.topic : "") },
      listings: [] as ChatListing[],
    };
  }
  return { response: { error: "Unknown tool" }, listings: [] as ChatListing[] };
}
