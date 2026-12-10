import { describe, expect, it } from "vitest";
import { badgeAriaLabel, computeUnreadMessagesCount, formatBadgeCount } from "@/lib/sidebar-badges";

describe("formatBadgeCount", () => {
  it("hides badge when count is 0 or negative", () => {
    expect(formatBadgeCount(0)).toBe("");
    expect(formatBadgeCount(-2)).toBe("");
    expect(formatBadgeCount(Number.NaN)).toBe("");
  });

  it("displays exact count up to cap and 9+ above cap", () => {
    expect(formatBadgeCount(1)).toBe("1");
    expect(formatBadgeCount(5)).toBe("5");
    expect(formatBadgeCount(9)).toBe("9");
    expect(formatBadgeCount(10)).toBe("9+");
    expect(formatBadgeCount(42)).toBe("9+");
  });
});

describe("badgeAriaLabel", () => {
  it("formats singular and plural accessibility labels", () => {
    expect(badgeAriaLabel("messages", 1)).toBe("1 unread message");
    expect(badgeAriaLabel("messages", 3)).toBe("3 unread messages");
    expect(badgeAriaLabel("notifications", 1)).toBe("1 unread notification");
    expect(badgeAriaLabel("notifications", 12)).toBe("12 unread notifications");
    expect(badgeAriaLabel("requests", 2)).toBe("2 pending requests");
    expect(badgeAriaLabel("enquiries", 1)).toBe("1 pending enquiry");
    expect(badgeAriaLabel("enquiries", 4)).toBe("4 pending enquiries");
    expect(badgeAriaLabel("admin", 1)).toBe("1 pending admin task");
    expect(badgeAriaLabel("admin", 5)).toBe("5 pending admin tasks");
  });
});

describe("computeUnreadMessagesCount", () => {
  it("counts only messages from other users newer than last_read_at per conversation", () => {
    const conversations = [
      { conversation_id: "c1", last_read_at: "2026-12-10T10:00:00.000Z" },
      { conversation_id: "c2", last_read_at: "2026-12-10T12:00:00.000Z" },
    ];
    const messages = [
      // Read already in c1
      { conversation_id: "c1", sender_id: "u2", created_at: "2026-12-10T09:55:00.000Z" },
      // Equal to last_read_at -> already read
      { conversation_id: "c1", sender_id: "u2", created_at: "2026-12-10T10:00:00.000Z" },
      // Sent by current user -> never counts as unread
      { conversation_id: "c1", sender_id: "me", created_at: "2026-12-10T10:05:00.000Z" },
      // Unread in c1 (2)
      { conversation_id: "c1", sender_id: "u2", created_at: "2026-12-10T10:01:00.000Z" },
      { conversation_id: "c1", sender_id: "u2", created_at: "2026-12-10T10:02:00.000Z" },
      // Read in c2 (c2 last_read_at is 12:00)
      { conversation_id: "c2", sender_id: "u3", created_at: "2026-12-10T11:30:00.000Z" },
      // Unread in c2 (1)
      { conversation_id: "c2", sender_id: "u3", created_at: "2026-12-10T12:15:00.000Z" },
    ];

    expect(computeUnreadMessagesCount(conversations, messages, "me")).toBe(3);
  });
});
