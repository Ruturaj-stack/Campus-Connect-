import { supabase } from "@/integrations/supabase/client";

export type SidebarBadgeKey = "messages" | "notifications" | "requests" | "enquiries" | "admin";

export type SidebarCounts = Record<SidebarBadgeKey, number>;

export const EMPTY_SIDEBAR_COUNTS: SidebarCounts = {
  messages: 0,
  notifications: 0,
  requests: 0,
  enquiries: 0,
  admin: 0,
};

export function formatBadgeCount(count: number, cap = 9): string {
  if (!Number.isFinite(count) || count <= 0) return "";
  const whole = Math.floor(count);
  return whole > cap ? `${cap}+` : String(whole);
}

export function badgeAriaLabel(key: SidebarBadgeKey, count: number): string {
  const n = Math.max(0, Math.floor(count));
  switch (key) {
    case "messages":
      return `${n} unread ${n === 1 ? "message" : "messages"}`;
    case "notifications":
      return `${n} unread ${n === 1 ? "notification" : "notifications"}`;
    case "requests":
      return `${n} pending ${n === 1 ? "request" : "requests"}`;
    case "enquiries":
      return `${n} pending ${n === 1 ? "enquiry" : "enquiries"}`;
    case "admin":
      return `${n} pending admin ${n === 1 ? "task" : "tasks"}`;
  }
}

export function computeUnreadMessagesCount(
  conversations: readonly { conversation_id: string; last_read_at: string }[],
  messages: readonly { conversation_id: string; created_at: string; sender_id: string }[],
  userId: string,
): number {
  if (!conversations.length || !messages.length || !userId) return 0;

  const lastReadByCid = new Map<string, number>();
  for (const conv of conversations) {
    lastReadByCid.set(conv.conversation_id, Date.parse(conv.last_read_at) || 0);
  }

  let unread = 0;
  for (const msg of messages) {
    if (msg.sender_id === userId) continue;
    const lastReadMs = lastReadByCid.get(msg.conversation_id);
    if (lastReadMs === undefined) continue;
    const createdMs = Date.parse(msg.created_at);
    if (Number.isFinite(createdMs) && createdMs > lastReadMs) {
      unread += 1;
    }
  }
  return unread;
}

async function fetchUnreadMessagesCount(userId: string): Promise<number> {
  const { data: conversations, error } = await supabase.rpc("my_conversations");
  if (error || !conversations?.length) return 0;

  let minLastReadAt = conversations[0]!.last_read_at;
  for (const conv of conversations) {
    if (conv.last_read_at < minLastReadAt) {
      minLastReadAt = conv.last_read_at;
    }
  }

  const cids = conversations.map((c) => c.conversation_id);
  const { data: messages, error: msgError } = await supabase
    .from("messages")
    .select("conversation_id, created_at, sender_id")
    .in("conversation_id", cids)
    .neq("sender_id", userId)
    .gt("created_at", minLastReadAt)
    .limit(500);

  if (msgError || !messages?.length) return 0;
  return computeUnreadMessagesCount(conversations, messages, userId);
}

async function fetchAdminPendingCount(institutionId: string | null): Promise<number> {
  let verifQuery = supabase
    .from("verification_requests")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");
  let propQuery = supabase
    .from("properties")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");
  let sharingQuery = supabase
    .from("room_sharing_posts")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");
  let reportQuery = supabase
    .from("reports")
    .select("*", { count: "exact", head: true })
    .eq("status", "open");

  if (institutionId) {
    verifQuery = verifQuery.eq("institution_id", institutionId);
    propQuery = propQuery.eq("institution_id", institutionId);
    sharingQuery = sharingQuery.eq("institution_id", institutionId);
    reportQuery = reportQuery.eq("institution_id", institutionId);
  }

  const [verifs, props, sharing, reports] = await Promise.all([
    verifQuery,
    propQuery,
    sharingQuery,
    reportQuery,
  ]);

  return (verifs.count ?? 0) + (props.count ?? 0) + (sharing.count ?? 0) + (reports.count ?? 0);
}

export async function fetchSidebarCounts({
  userId,
  isAdmin,
  isOwner,
  institutionId,
}: {
  userId: string;
  isAdmin: boolean;
  isOwner: boolean;
  institutionId: string | null;
}): Promise<SidebarCounts> {
  const [messages, notificationsRes, requestsRes, enquiriesRes, admin] = await Promise.all([
    fetchUnreadMessagesCount(userId),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .is("read_at", null),
    isOwner
      ? Promise.resolve({ count: 0 })
      : supabase
          .from("roommate_requests")
          .select("*", { count: "exact", head: true })
          .eq("recipient_id", userId)
          .eq("status", "pending"),
    isOwner
      ? supabase
          .from("property_enquiries")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending")
      : Promise.resolve({ count: 0 }),
    isAdmin ? fetchAdminPendingCount(institutionId) : Promise.resolve(0),
  ]);

  return {
    messages,
    notifications: notificationsRes.count ?? 0,
    requests: requestsRes.count ?? 0,
    enquiries: enquiriesRes.count ?? 0,
    admin,
  };
}
