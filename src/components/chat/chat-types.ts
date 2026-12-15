export type ChatRole = "user" | "assistant";

export type ChatMessageData = {
  id: string;
  role: ChatRole;
  content: string;
};

export type ChatListing = {
  id: string;
  title: string;
  price: number;
  area: string;
  type: string;
  highlights?: string;
};

export type StoredChat = {
  messages: ChatMessageData[];
  listings: Record<string, ChatListing>;
};

export const CHAT_MAX_MESSAGES = 10;
export const CHAT_MAX_CHARS = 500;
export const CHAT_STORAGE_PREFIX = "cc-chat-v1";

/** Starter that hands the student over to the multi-step Move Concierge. */
export const CONCIERGE_STARTER_PROMPT = "Plan my whole move";

export const STARTER_PROMPTS = [
  CONCIERGE_STARTER_PROMPT,
  "Find a PG under ₹8,000",
  "Help me find a roommate",
  "How do I post a room?",
] as const;

export function newChatId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

const LISTING_LINK =
  /\/properties\/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/g;

export function listingIdsIn(content: string): string[] {
  const ids = new Set<string>();
  for (const match of content.matchAll(LISTING_LINK)) {
    const id = match[1];
    if (id) ids.add(id.toLowerCase());
  }
  return [...ids];
}

export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/unauthorized|not authenticated|sign in/i.test(message)) {
    return "Please sign in again to chat with CampusBot.";
  }
  if (/too quickly/i.test(message)) {
    return "You're sending messages too quickly. Please wait a minute and try again.";
  }
  if (/^campusbot/i.test(message) || /^i couldn't/i.test(message)) return message;
  if (/very busy right now|wait a bit and try again|can't reach the AI service|taking a break|isn't configured/i.test(message)) {
    return message;
  }
  if (/^the ai/i.test(message)) return message;
  return "Something went wrong. Please try again.";
}

export function readStoredChat(key: string): StoredChat {
  if (typeof window === "undefined") return { messages: [], listings: {} };
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return { messages: [], listings: {} };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return { messages: [], listings: {} };
    const record = parsed as Record<string, unknown>;
    const messages = Array.isArray(record["messages"])
      ? record["messages"].filter(isStoredMessage).slice(-30)
      : [];
    const listings: Record<string, ChatListing> = {};
    const rawListings = record["listings"];
    if (rawListings && typeof rawListings === "object") {
      for (const [id, value] of Object.entries(rawListings)) {
        const listing = toListing(value);
        if (listing) listings[id] = listing;
      }
    }
    return { messages, listings };
  } catch {
    return { messages: [], listings: {} };
  }
}

function isStoredMessage(value: unknown): value is ChatMessageData {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record["id"] === "string" &&
    (record["role"] === "user" || record["role"] === "assistant") &&
    typeof record["content"] === "string"
  );
}

function toListing(value: unknown): ChatListing | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record["id"] !== "string" ||
    typeof record["title"] !== "string" ||
    typeof record["price"] !== "number" ||
    typeof record["area"] !== "string" ||
    typeof record["type"] !== "string"
  ) {
    return null;
  }
  const highlight = record["highlights"];
  return {
    id: record["id"],
    title: record["title"],
    price: record["price"],
    area: record["area"],
    type: record["type"],
    ...(typeof highlight === "string" ? { highlights: highlight } : {}),
  };
}
