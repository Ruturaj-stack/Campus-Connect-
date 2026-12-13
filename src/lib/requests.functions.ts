import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildMyRequests,
  type MyRequestItem,
  type OwnerProfileSummaryRow,
  type ProfileSummaryRow,
  type PropertySummaryRow,
  type SharedPostSummaryRow,
} from "./requests-helpers";

export const getMyRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyRequestItem[]> => {
    setResponseHeader("Cache-Control", "no-store");
    const userId = context.userId;

    const [roommateRes, enquiryRes] = await Promise.all([
      context.supabase
        .from("roommate_requests")
        .select("id, sender_id, recipient_id, post_id, status, created_at")
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(100),
      context.supabase
        .from("property_enquiries")
        .select("id, property_id, user_id, message, status, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (roommateRes.error) {
      throw new Error(roommateRes.error.message || "Could not load roommate requests");
    }
    if (enquiryRes.error) {
      throw new Error(enquiryRes.error.message || "Could not load property enquiries");
    }

    const roommateRequests = roommateRes.data ?? [];
    const propertyEnquiries = enquiryRes.data ?? [];

    const postIds = Array.from(
      new Set(roommateRequests.map((r) => r.post_id).filter((id): id is string => Boolean(id))),
    );
    const propertyIds = Array.from(
      new Set(propertyEnquiries.map((e) => e.property_id).filter(Boolean)),
    );
    const counterpartUserIds = new Set<string>();
    for (const r of roommateRequests) {
      counterpartUserIds.add(r.sender_id === userId ? r.recipient_id : r.sender_id);
    }

    let profiles: ProfileSummaryRow[] = [];
    let ownerProfiles: OwnerProfileSummaryRow[] = [];
    let sharedPosts: SharedPostSummaryRow[] = [];
    let properties: PropertySummaryRow[] = [];

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

      const [postsRes, propsRes] = await Promise.all([
        postIds.length
          ? supabaseAdmin
              .from("room_sharing_posts")
              .select(
                "id, location, rent, total_rent, deposit, capacity, available_from, description, preferences, facilities, image_urls, status, user_id",
              )
              .in("id", postIds)
          : Promise.resolve({ data: [] as SharedPostSummaryRow[], error: null }),
        propertyIds.length
          ? supabaseAdmin
              .from("properties")
              .select("id, name, location, type, rent, owner_id, status")
              .in("id", propertyIds)
          : Promise.resolve({ data: [] as PropertySummaryRow[], error: null }),
      ]);

      sharedPosts = postsRes.data ?? [];
      properties = propsRes.data ?? [];

      const ownerIds = Array.from(new Set(properties.map((p) => p.owner_id).filter(Boolean)));
      for (const ownerId of ownerIds) counterpartUserIds.add(ownerId);
      const profileIds = Array.from(counterpartUserIds).filter(Boolean);

      const [profilesRes, ownersRes] = await Promise.all([
        profileIds.length
          ? supabaseAdmin
              .from("profiles")
              .select("id, full_name, avatar_url, course, academic_year")
              .in("id", profileIds)
          : Promise.resolve({ data: [] as ProfileSummaryRow[], error: null }),
        ownerIds.length
          ? supabaseAdmin
              .from("owner_profiles")
              .select("user_id, business_name")
              .in("user_id", ownerIds)
          : Promise.resolve({ data: [] as OwnerProfileSummaryRow[], error: null }),
      ]);

      profiles = profilesRes.data ?? [];
      ownerProfiles = ownersRes.data ?? [];
    } catch {
      // Fallback to caller-scoped client when service-role credentials are unavailable.
      const [postsRes, propsRes] = await Promise.all([
        postIds.length
          ? context.supabase
              .from("room_sharing_posts")
              .select(
                "id, location, rent, total_rent, deposit, capacity, available_from, description, preferences, facilities, image_urls, status, user_id",
              )
              .in("id", postIds)
          : Promise.resolve({ data: [] as SharedPostSummaryRow[], error: null }),
        propertyIds.length
          ? context.supabase
              .from("properties")
              .select("id, name, location, type, rent, owner_id, status")
              .in("id", propertyIds)
          : Promise.resolve({ data: [] as PropertySummaryRow[], error: null }),
      ]);
      sharedPosts = postsRes.data ?? [];
      properties = propsRes.data ?? [];
    }

    return buildMyRequests({
      currentUserId: userId,
      roommateRequests,
      propertyEnquiries,
      profiles,
      ownerProfiles,
      sharedPosts,
      properties,
    });
  });
