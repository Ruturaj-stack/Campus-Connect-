/**
 * Automated, explainable trust checks for listings.
 *
 * Pure and deterministic: no network, no AI, no user identity signals.
 * Use only listing data that exists; missing data becomes "not enough data",
 * never a guess and never a penalty disguised as certainty.
 */

export type TrustLevel = "high" | "medium" | "low";
export type TrustImpact = "positive" | "neutral" | "risk" | "unknown";

export type TrustSignal = {
  key: string;
  label: string;
  impact: TrustImpact;
  points: number;
  maxPoints: number;
  detail: string;
  tip?: string;
};

export type TrustScore = {
  score: number;
  level: TrustLevel;
  signals: TrustSignal[];
};

export type TrustListing = {
  id: string;
  owner_id?: string | null;
  name?: string | null;
  description?: string | null;
  location?: string | null;
  type?: string | null;
  rent?: number | null;
  deposit?: number | null;
  amenities?: string[] | null;
  latitude?: number | null;
  longitude?: number | null;
  available_beds?: number | null;
  available_from?: string | null;
  status?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  verification_status?: string | null;
  owner_verification_status?: string | null;
  owner_verified?: boolean | null;
  photo_count?: number | null;
  photos_loaded?: boolean | null;
  property_images?: { url?: string | null; position?: number | null }[] | null;
};

export type AreaStats = {
  medianRent: number | null;
  sampleSize: number;
};

export type AreaStatEntry = {
  area: string;
  type: string;
  medianRent: number;
  sampleSize: number;
};

/**
 * Weights (points). Tune these in one place.
 * Total max = 100. "Risk" signals subtract from their max; "unknown" gives 0.
 * Fairness: no owner identity/name/gender/religion/demographics are used.
 */
export const TRUST_WEIGHTS = {
  price: { max: 20, veryLowRatio: 0.5, lowRatio: 0.75, highRatio: 1.8, veryHighRatio: 2.2 },
  photos: { max: 20, goodCount: 3, okCount: 2 },
  description: { max: 15, minLength: 40, goodLength: 120 },
  verification: { max: 20, approved: 8, verifiedOwner: 7, recentlyUpdated: 5, recentDays: 45, staleDays: 180 },
  completeness: { max: 15, perField: 3 }, // address, deposit, amenities, distance, availability
  duplicate: { max: 10 },
} as const;

export const TRUST_LEVELS = {
  high: { min: 75, label: "High", tone: "positive" as const },
  medium: { min: 45, label: "Medium", tone: "caution" as const },
  low: { min: 0, label: "Low", tone: "risk" as const },
} as const;

const PRESSURE_PATTERNS: { label: string; re: RegExp }[] = [
  { label: "pay advance now", re: /\b(pay|send|transfer)\b.{0,30}\b(advance|deposit|token|booking)\b.{0,20}\b(now|today|immediately|asap|urgent)\b/i },
  { label: "urgent/limited pressure", re: /\b(urgent|urgently|limited rooms?|only\s+\d+\s+left|book now|hurry|act fast|last chance)\b/i },
  { label: "pay outside the platform", re: /\b(whatsapp|gpay|google pay|phonepe|paytm|upi|bank transfer|direct transfer|cash only)\b.{0,40}\b(pay|send|transfer|advance)\b|\b(pay|send|transfer|advance)\b.{0,40}\b(whatsapp|gpay|google pay|phonepe|paytm|upi|bank transfer|direct transfer|cash only)\b/i },
];

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
function hasText(value: unknown): boolean {
  return clean(value).length > 0;
}
function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export function normalizeListingText(name: string, description: string): string {
  const combined = `${clean(name)} ${clean(description)}`.trim();
  const normalized = normalizeText(combined);
  // Ignore tiny strings so we don't flag generic titles as duplicates.
  return normalized.length >= 35 ? normalized : "";
}
function areaKey(value: unknown): string {
  return clean(value as string).toLowerCase().replace(/\s+/g, " ").trim();
}
function typeKey(value: unknown): string {
  return clean(value as string).toLowerCase().replace(/\s+/g, " ").trim();
}
function photoCount(listing: TrustListing): number {
  if (typeof listing.photo_count === "number" && Number.isFinite(listing.photo_count)) {
    return Math.max(0, Math.round(listing.photo_count));
  }
  if (Array.isArray(listing.property_images)) return listing.property_images.length;
  return 0;
}
function daysSince(iso: string | null | undefined): number | null {
  const value = clean(iso);
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  const diff = Date.now() - time;
  return diff < 0 ? 0 : Math.floor(diff / (24 * 60 * 60 * 1000));
}
function median(values: number[]): number | null {
  const nums = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 === 1 ? (nums[mid] ?? null) : (((nums[mid - 1] ?? 0) + (nums[mid] ?? 0)) / 2);
}

/** Compute median rent per (area,type) from existing listing rows. Pure, no fetching. */
export function buildAreaStats(
  listings: Array<{ location?: string | null; type?: string | null; rent?: number | null }>,
): AreaStatEntry[] {
  const groups = new Map<string, { area: string; type: string; rents: number[] }>();
  for (const row of listings) {
    const area = areaKey(row.location);
    const type = typeKey(row.type);
    const rent = typeof row.rent === "number" ? row.rent : Number(row.rent);
    if (!area || !type || !Number.isFinite(rent) || rent <= 0) continue;
    const key = `${area}__${type}`;
    const group = groups.get(key) ?? { area, type, rents: [] };
    group.rents.push(rent);
    groups.set(key, group);
  }
  const out: AreaStatEntry[] = [];
  for (const group of groups.values()) {
    const m = median(group.rents);
    if (m !== null) out.push({ area: group.area, type: group.type, medianRent: m, sampleSize: group.rents.length });
  }
  return out;
}

export function areaStatsFor(
  listing: Pick<TrustListing, "location" | "type">,
  stats: AreaStatEntry[] | null | undefined,
): AreaStats {
  const area = areaKey(listing.location);
  const type = typeKey(listing.type);
  if (!area || !type || !stats?.length) return { medianRent: null, sampleSize: 0 };
  const match = stats.find((s) => s.area === area && s.type === type);
  return match ? { medianRent: match.medianRent, sampleSize: match.sampleSize } : { medianRent: null, sampleSize: 0 };
}

function priceSignal(listing: TrustListing, stats: AreaStats): TrustSignal {
  const rent = typeof listing.rent === "number" && Number.isFinite(listing.rent) ? listing.rent : null;
  const max = TRUST_WEIGHTS.price.max;
  if (rent === null || rent <= 0) {
    return { key: "price", label: "Price check", impact: "unknown", points: 0, maxPoints: max, detail: "Not enough data to compare the rent.", tip: "Confirm the full monthly rent and what it includes before visiting." };
  }
  if (!stats.medianRent || stats.sampleSize < 2) {
    return { key: "price", label: "Price check", impact: "unknown", points: Math.round(max * 0.5), maxPoints: max, detail: "Not enough similar listings in this area/type to compare price yet.", tip: "Compare with nearby listings and confirm what the rent covers." };
  }
  const ratio = rent / stats.medianRent;
  if (ratio < TRUST_WEIGHTS.price.veryLowRatio) {
    return { key: "price", label: "Price check", impact: "risk", points: 2, maxPoints: max, detail: `Rent is far below the usual ${listing.type ?? "listing"} price in this area (about ${Math.round(ratio * 100)}% of the local median). Very low prices can be a bait-and-switch risk.`, tip: "Ask for a visit before paying and confirm the real rent in writing." };
  }
  if (ratio < TRUST_WEIGHTS.price.lowRatio) {
    return { key: "price", label: "Price check", impact: "risk", points: 8, maxPoints: max, detail: `Rent is lower than most similar listings nearby (about ${Math.round(ratio * 100)}% of the local median). That can be fine, but confirm why.`, tip: "Ask what's included and why the price is lower than nearby options." };
  }
  if (ratio > TRUST_WEIGHTS.price.veryHighRatio) {
    return { key: "price", label: "Price check", impact: "risk", points: 10, maxPoints: max, detail: `Rent is much higher than most similar listings nearby (about ${Math.round(ratio * 100)}% of the local median).`, tip: "Compare inclusions and ask the owner to explain the premium." };
  }
  if (ratio > TRUST_WEIGHTS.price.highRatio) {
    return { key: "price", label: "Price check", impact: "neutral", points: 14, maxPoints: max, detail: `Rent is above the local median for similar listings (about ${Math.round(ratio * 100)}%).`, tip: "Check whether food, AC, or a private room explains the difference." };
  }
  return { key: "price", label: "Price check", impact: "positive", points: max, maxPoints: max, detail: "Rent is in the normal range for similar listings in this area." };
}

function photosSignal(listing: TrustListing): TrustSignal {
  const count = photoCount(listing);
  const loaded = listing.photos_loaded;
  const max = TRUST_WEIGHTS.photos.max;
  if (loaded === false) {
    return { key: "photos", label: "Photos", impact: "risk", points: 4, maxPoints: max, detail: "Photos were listed but could not be loaded. That makes the listing harder to trust.", tip: "Ask the owner to resend clear photos or show the room on a video call before visiting." };
  }
  if (count <= 0) {
    return { key: "photos", label: "Photos", impact: "unknown", points: 0, maxPoints: max, detail: "No photos available to check.", tip: "Ask for real photos of the room, bathroom, and entrance before paying anything." };
  }
  if (count === 1) {
    return { key: "photos", label: "Photos", impact: "risk", points: 6, maxPoints: max, detail: "Only 1 photo is available. Too few photos make it hard to verify the room.", tip: "Ask for more photos (room, bathroom, building) and do an in-person visit." };
  }
  if (count < TRUST_WEIGHTS.photos.goodCount) {
    return { key: "photos", label: "Photos", impact: "neutral", points: 12, maxPoints: max, detail: `${count} photos available. A few more angles would make the listing clearer.`, tip: "Ask for bathroom and entrance photos if they are missing." };
  }
  return { key: "photos", label: "Photos", impact: "positive", points: max, maxPoints: max, detail: `${count} photos available, which helps you see the place before visiting.` };
}

function descriptionSignal(listing: TrustListing): TrustSignal {
  const desc = clean(listing.description);
  const max = TRUST_WEIGHTS.description.max;
  if (!desc) {
    return { key: "description", label: "Description quality", impact: "unknown", points: 0, maxPoints: max, detail: "No description provided, so details can't be checked.", tip: "Ask the owner for house rules, what's included, and who to contact on arrival." };
  }
  const reasons: string[] = [];
  let points: number = max;
  let impact: TrustImpact = "positive";

  if (desc.length < TRUST_WEIGHTS.description.minLength) {
    reasons.push("very short");
    points -= 7;
    impact = "risk";
  } else if (desc.length < TRUST_WEIGHTS.description.goodLength) {
    points -= 2;
    impact = "neutral";
  }

  const letters = desc.replace(/[^A-Za-z]/g, "");
  const upper = letters.replace(/[^A-Z]/g, "").length;
  const isAllCaps = letters.length >= 20 && upper / letters.length > 0.75;
  if (isAllCaps) {
    reasons.push("mostly ALL CAPS");
    points -= 4;
    impact = "risk";
  }

  const matched: string[] = [];
  for (const pattern of PRESSURE_PATTERNS) {
    if (pattern.re.test(desc)) matched.push(pattern.label);
  }
  if (matched.length > 0) {
    reasons.push(`pressure/payment wording (${matched.join(", ")})`);
    points -= 6 + Math.min(4, matched.length * 2);
    impact = "risk";
  }

  points = clamp(points, 0, max);
  if (impact === "positive") {
    return { key: "description", label: "Description quality", impact, points, maxPoints: max, detail: "Description is clear and does not show common pressure language." };
  }
  const detail = impact === "risk"
    ? `Description looks ${reasons.join("; ")}.`
    : "Description is a bit brief; a few more details would help.";
  return { key: "description", label: "Description quality", impact, points, maxPoints: max, detail, tip: "Never pay an advance before visiting. Ask for details in writing on the platform." };
}

function verificationSignal(listing: TrustListing): TrustSignal {
  const max = TRUST_WEIGHTS.verification.max;
  let points = 0;
  const parts: string[] = [];

  const approved = clean(listing.status).toLowerCase() === "approved";
  if (approved) {
    points += TRUST_WEIGHTS.verification.approved;
    parts.push("listing is approved by moderators");
  } else {
    parts.push("listing is not marked approved");
  }

  const ownerStatus = clean(listing.owner_verification_status).toLowerCase();
  const ownerVerified = listing.owner_verified === true || ownerStatus === "verified" || ownerStatus === "approved";
  const ownerStatusKnown = listing.owner_verified !== undefined || ownerStatus.length > 0;
  if (ownerVerified) {
    points += TRUST_WEIGHTS.verification.verifiedOwner;
    parts.push("owner is verified");
  } else if (ownerStatusKnown) {
    parts.push("owner verification is not confirmed");
  } else {
    parts.push("owner verification status not available");
  }

  const age = daysSince(listing.updated_at ?? listing.created_at ?? null);
  if (age === null) {
    parts.push("update date not available");
  } else if (age <= TRUST_WEIGHTS.verification.recentDays) {
    points += TRUST_WEIGHTS.verification.recentlyUpdated;
    parts.push(`updated ${age} day${age === 1 ? "" : "s"} ago`);
  } else if (age <= TRUST_WEIGHTS.verification.staleDays) {
    points += 2;
    parts.push(`updated ${age} days ago`);
  } else {
    parts.push(`not updated in ${age} days`);
  }

  const impact: TrustImpact = points >= 15 ? "positive" : points >= 8 ? "neutral" : "risk";
  const tip = !approved
    ? "Only deal with approved listings and confirm details with the owner."
    : age !== null && age > TRUST_WEIGHTS.verification.staleDays
      ? "Ask the owner to confirm the room is still available and the price is current."
      : undefined;
  return { key: "verification", label: "Verification & freshness", impact, points: clamp(points, 0, max), maxPoints: max, detail: parts.join("; ") + ".", ...(tip ? { tip } : {}) };
}

function completenessSignal(listing: TrustListing): TrustSignal {
  const max = TRUST_WEIGHTS.completeness.max;
  const fields: { ok: boolean; label: string; tip: string }[] = [
    { ok: hasText(listing.location), label: "address/area", tip: "Ask for the full address and a landmark." },
    { ok: typeof listing.deposit === "number" && Number.isFinite(listing.deposit) && listing.deposit >= 0, label: "deposit", tip: "Confirm the deposit amount and refund terms." },
    { ok: Array.isArray(listing.amenities) && listing.amenities.length > 0, label: "amenities", tip: "Ask which amenities are included in the rent." },
    { ok: typeof listing.latitude === "number" && typeof listing.longitude === "number", label: "distance/map location", tip: "Confirm the exact location and commute to campus." },
    { ok: typeof listing.available_beds === "number" || hasText(listing.available_from), label: "availability", tip: "Confirm how many beds are free and the move-in date." },
  ];
  const present = fields.filter((f) => f.ok);
  const missing = fields.filter((f) => !f.ok);
  const points: number = Math.min(max, present.length * TRUST_WEIGHTS.completeness.perField);
  if (present.length === 0) {
    return { key: "completeness", label: "Listing completeness", impact: "unknown", points: 0, maxPoints: max, detail: "Not enough listing details to check completeness.", tip: "Ask for address, deposit, amenities, and availability before visiting." };
  }
  const impact: TrustImpact = missing.length === 0 ? "positive" : missing.length <= 2 ? "neutral" : "risk";
  const detail = missing.length === 0
    ? "Key details are filled in (address, deposit, amenities, location, availability)."
    : `Missing: ${missing.map((m) => m.label).join(", ")}.`;
  const tip = missing[0]?.tip;
  return { key: "completeness", label: "Listing completeness", impact, points, maxPoints: max, detail, ...(tip ? { tip } : {}) };
}

function duplicateSignal(listing: TrustListing, others: TrustListing[]): TrustSignal {
  const max = TRUST_WEIGHTS.duplicate.max;
  const text = normalizeListingText(clean(listing.name), clean(listing.description));
  if (!text) {
    return { key: "duplicate", label: "Duplicate check", impact: "unknown", points: Math.round(max * 0.6), maxPoints: max, detail: "Not enough text to check for duplicates.", tip: "Compare photos and address carefully if you see similar listings." };
  }
  const owner = clean(listing.owner_id);
  const match = others.find((other) => {
    if (!other || other.id === listing.id) return false;
    const otherOwner = clean(other.owner_id);
    if (owner && otherOwner && owner === otherOwner) return false; // same owner reposting is not the signal
    const otherText = normalizeListingText(clean(other.name), clean(other.description));
    return otherText.length > 0 && otherText === text;
  });
  if (match) {
    return { key: "duplicate", label: "Duplicate check", impact: "risk", points: 0, maxPoints: max, detail: "This title/description is very similar to another listing from a different owner.", tip: "Compare addresses/photos and confirm you are dealing with the real owner." };
  }
  return { key: "duplicate", label: "Duplicate check", impact: "positive", points: max, maxPoints: max, detail: "No matching title/description found across different owners." };
}

export function trustLevel(score: number): TrustLevel {
  if (score >= TRUST_LEVELS.high.min) return "high";
  if (score >= TRUST_LEVELS.medium.min) return "medium";
  return "low";
}

export function scoreListing(
  listing: TrustListing,
  opts: { areaStats?: AreaStats | null; otherListings?: TrustListing[] } = {},
): TrustScore {
  const stats = opts.areaStats ?? { medianRent: null, sampleSize: 0 };
  const signals: TrustSignal[] = [
    priceSignal(listing, stats),
    photosSignal(listing),
    descriptionSignal(listing),
    verificationSignal(listing),
    completenessSignal(listing),
    duplicateSignal(listing, opts.otherListings ?? []),
  ];
  const raw = signals.reduce((sum, s) => sum + s.points, 0);
  const score = clamp(Math.round(raw), 0, 100);
  return { score, level: trustLevel(score), signals };
}

export function trustSummary(result: TrustScore): string {
  const risks = result.signals.filter((s) => s.impact === "risk").map((s) => s.label.toLowerCase());
  if (risks.length === 0) return "No major risk signals detected by automated checks.";
  return `Automated checks flagged: ${risks.slice(0, 3).join(", ")}.`;
}
