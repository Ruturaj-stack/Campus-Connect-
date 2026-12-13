import { describe, expect, it } from "vitest";
import { buildMyRequests, getUserInitials, isValidHttpUrl } from "@/lib/requests-helpers";

describe("requests-helpers", () => {
  it("resolves outgoing and incoming roommate requests with user names and shared home info", () => {
    const items = buildMyRequests({
      currentUserId: "user-me",
      roommateRequests: [
        {
          id: "req-out",
          sender_id: "user-me",
          recipient_id: "user-rahul",
          post_id: "post-1",
          status: "pending",
          created_at: "2026-12-13T10:00:00.000Z",
        },
        {
          id: "req-in",
          sender_id: "user-priya",
          recipient_id: "user-me",
          post_id: null,
          status: "accepted",
          created_at: "2026-12-12T10:00:00.000Z",
        },
      ],
      propertyEnquiries: [
        {
          id: "enq-1",
          property_id: "prop-1",
          user_id: "user-me",
          message: "Is a bed available from January?",
          status: "pending",
          created_at: "2026-12-14T08:00:00.000Z",
        },
      ],
      profiles: [
        {
          id: "user-rahul",
          full_name: "Rahul Sharma",
          avatar_url: "https://example.com/rahul.jpg",
          course: "MCA",
          academic_year: "2nd Year",
        },
        {
          id: "user-priya",
          full_name: "Priya Patel",
          avatar_url: null,
          course: "B.Tech",
          academic_year: null,
        },
        {
          id: "owner-1",
          full_name: "Ramesh Verma",
          avatar_url: null,
          course: null,
          academic_year: null,
        },
      ],
      ownerProfiles: [{ user_id: "owner-1", business_name: "Sai Student Stays" }],
      sharedPosts: [
        {
          id: "post-1",
          location: "Shelar Nagar, Dombivli East",
          rent: 7500,
          total_rent: 15000,
          deposit: 15000,
          capacity: 2,
          available_from: "2027-01-01",
          description: "Bright 2BHK near NMITD",
          preferences: "Quiet, non-smoker",
          facilities: ["WiFi", "Washing Machine"],
          image_urls: [],
          status: "approved",
          user_id: "user-rahul",
        },
      ],
      properties: [
        {
          id: "prop-1",
          name: "Sunshine PG Residency",
          location: "Dadar West",
          type: "PG",
          rent: 12000,
          owner_id: "owner-1",
          status: "approved",
        },
      ],
    });

    expect(items).toHaveLength(3);
    // Sorted newest-first
    expect(items.map((item) => item.id)).toEqual(["enq-1", "req-out", "req-in"]);

    expect(items[0]).toMatchObject({
      source: "property_enquiry",
      direction: "outgoing",
      counterpart: { fullName: "Sai Student Stays" },
      home: {
        kind: "property",
        id: "prop-1",
        name: "Sunshine PG Residency",
      },
      message: "Is a bed available from January?",
    });

    expect(items[1]).toMatchObject({
      source: "roommate_request",
      direction: "outgoing",
      status: "pending",
      counterpart: {
        id: "user-rahul",
        fullName: "Rahul Sharma",
        avatarUrl: "https://example.com/rahul.jpg",
      },
      home: {
        kind: "shared_post",
        id: "post-1",
        name: "Shelar Nagar, Dombivli East",
        rent: 7500,
      },
    });

    expect(items[2]).toMatchObject({
      source: "roommate_request",
      direction: "incoming",
      status: "accepted",
      counterpart: {
        id: "user-priya",
        fullName: "Priya Patel",
        avatarUrl: null,
      },
      home: null,
    });
  });

  it("handles missing user profiles and missing properties gracefully", () => {
    const items = buildMyRequests({
      currentUserId: "user-me",
      roommateRequests: [
        {
          id: "req-missing",
          sender_id: "user-me",
          recipient_id: "user-unknown",
          post_id: "missing-post",
          status: "withdrawn",
          created_at: "2026-12-09T09:00:00.000Z",
        },
      ],
      propertyEnquiries: [
        {
          id: "enq-missing",
          property_id: "missing-prop",
          user_id: "user-me",
          message: "Checking availability",
          status: "closed",
          created_at: "2026-12-08T09:00:00.000Z",
        },
      ],
      profiles: [],
      ownerProfiles: [],
      sharedPosts: [],
      properties: [],
    });

    expect(items[0]).toMatchObject({
      counterpart: { fullName: "CampNest student", avatarUrl: null },
      home: null,
    });
    expect(items[1]).toMatchObject({
      counterpart: { fullName: "Property owner", avatarUrl: null },
      home: null,
    });
  });

  it("computes initials and validates avatar URLs", () => {
    expect(getUserInitials("Rahul Sharma")).toBe("RS");
    expect(getUserInitials("Priya")).toBe("P");
    expect(getUserInitials("   ")).toBe("CN");
    expect(isValidHttpUrl("https://cdn.example.com/avatar.png")).toBe(true);
    expect(isValidHttpUrl("http://localhost:8080/a.png")).toBe(true);
    expect(isValidHttpUrl("storage/path/only.png")).toBe(false);
    expect(isValidHttpUrl(null)).toBe(false);
  });
});
