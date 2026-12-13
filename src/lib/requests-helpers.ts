export type RequestCounterpart = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  course: string | null;
  academicYear: string | null;
};

export type RequestHomeInfo =
  | {
      kind: "property";
      id: string;
      name: string;
      location: string;
      type: string;
      rent: number;
      status: string;
    }
  | {
      kind: "shared_post";
      id: string;
      name: string;
      location: string;
      rent: number;
      totalRent: number;
      deposit: number;
      capacity: number;
      availableFrom: string | null;
      description: string;
      preferences: string;
      facilities: string[];
      imageUrls: string[];
      status: string;
    };

export type MyRequestItem = {
  id: string;
  source: "roommate_request" | "property_enquiry";
  direction: "outgoing" | "incoming";
  status: string;
  createdAt: string;
  counterpart: RequestCounterpart;
  home: RequestHomeInfo | null;
  message?: string;
};

export type RoommateRequestRow = {
  id: string;
  sender_id: string;
  recipient_id: string;
  post_id: string | null;
  status: string;
  created_at: string;
};

export type PropertyEnquiryRow = {
  id: string;
  property_id: string;
  user_id: string;
  message: string;
  status: string;
  created_at: string;
};

export type ProfileSummaryRow = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  course: string | null;
  academic_year: string | null;
};

export type OwnerProfileSummaryRow = {
  user_id: string;
  business_name: string;
};

export type SharedPostSummaryRow = {
  id: string;
  location: string;
  rent: number;
  total_rent: number;
  deposit: number;
  capacity: number;
  available_from: string | null;
  description: string;
  preferences: string;
  facilities: string[];
  image_urls: string[];
  status: string;
  user_id: string;
};

export type PropertySummaryRow = {
  id: string;
  name: string;
  location: string;
  type: string;
  rent: number;
  owner_id: string;
  status: string;
};

export function getUserInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return initials || "CN";
}

export function isValidHttpUrl(url: string | null | undefined): url is string {
  return typeof url === "string" && /^https?:\/\//i.test(url.trim());
}

export function buildMyRequests({
  currentUserId,
  roommateRequests,
  propertyEnquiries,
  profiles,
  ownerProfiles,
  sharedPosts,
  properties,
}: {
  currentUserId: string;
  roommateRequests: readonly RoommateRequestRow[];
  propertyEnquiries: readonly PropertyEnquiryRow[];
  profiles: readonly ProfileSummaryRow[];
  ownerProfiles: readonly OwnerProfileSummaryRow[];
  sharedPosts: readonly SharedPostSummaryRow[];
  properties: readonly PropertySummaryRow[];
}): MyRequestItem[] {
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const ownerByUserId = new Map(ownerProfiles.map((o) => [o.user_id, o]));
  const postById = new Map(sharedPosts.map((p) => [p.id, p]));
  const propertyById = new Map(properties.map((p) => [p.id, p]));

  const items: MyRequestItem[] = [];

  for (const r of roommateRequests) {
    const direction: "outgoing" | "incoming" =
      r.sender_id === currentUserId ? "outgoing" : "incoming";
    const counterpartId = direction === "outgoing" ? r.recipient_id : r.sender_id;
    const profile = profileById.get(counterpartId);
    const fullName = profile?.full_name?.trim() || "CampNest student";

    const post = r.post_id ? postById.get(r.post_id) : undefined;
    const home: RequestHomeInfo | null = post
      ? {
          kind: "shared_post",
          id: post.id,
          name: post.location,
          location: post.location,
          rent: post.rent,
          totalRent: post.total_rent,
          deposit: post.deposit,
          capacity: post.capacity,
          availableFrom: post.available_from,
          description: post.description,
          preferences: post.preferences,
          facilities: post.facilities,
          imageUrls: post.image_urls,
          status: post.status,
        }
      : null;

    items.push({
      id: r.id,
      source: "roommate_request",
      direction,
      status: r.status,
      createdAt: r.created_at,
      counterpart: {
        id: counterpartId,
        fullName,
        avatarUrl: profile?.avatar_url ?? null,
        course: profile?.course ?? null,
        academicYear: profile?.academic_year ?? null,
      },
      home,
    });
  }

  for (const e of propertyEnquiries) {
    const property = propertyById.get(e.property_id);
    const ownerId = property?.owner_id ?? "";
    const ownerProfile = ownerId ? ownerByUserId.get(ownerId) : undefined;
    const profile = ownerId ? profileById.get(ownerId) : undefined;
    const ownerName =
      ownerProfile?.business_name?.trim() || profile?.full_name?.trim() || "Property owner";

    items.push({
      id: e.id,
      source: "property_enquiry",
      direction: "outgoing",
      status: e.status,
      createdAt: e.created_at,
      counterpart: {
        id: ownerId,
        fullName: ownerName,
        avatarUrl: profile?.avatar_url ?? null,
        course: null,
        academicYear: null,
      },
      home: property
        ? {
            kind: "property",
            id: property.id,
            name: property.name,
            location: property.location,
            type: property.type,
            rent: property.rent,
            status: property.status,
          }
        : null,
      message: e.message,
    });
  }

  items.sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
  return items;
}
