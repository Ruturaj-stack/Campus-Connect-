/**
 * Pure helpers for Move Concierge. No network, database or model access, so
 * both the server agent and unit tests can use them.
 */

export type DraftLanguage = "en" | "hi" | "mr";

const DEVANAGARI = /[\u0900-\u097F]/;
const MARATHI_MARKERS = /(आहे|करा|मला|पाहिजे|भाडे|कुठे|होईल|कृपया|नमस्कार|किती|द्या)/;
const HINDI_MARKERS = /(है|हैं|करना|मुझे|चाहिए|किराया|कृपया|नमस्कार|बताइए|करें)/;

/** Detects the language of the user's note using script and common markers. */
export function detectLanguage(text: string | undefined): DraftLanguage {
  if (!text || !DEVANAGARI.test(text)) return "en";
  if (MARATHI_MARKERS.test(text) && !HINDI_MARKERS.test(text.replace(MARATHI_MARKERS, ""))) {
    return "mr";
  }
  if (HINDI_MARKERS.test(text)) return "hi";
  return "mr";
}

/** Removes contact details and control characters from model-authored text. */
export function scrubText(value: string, maxLength = 1200): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[contact hidden]")
    .replace(/(?:\+?\d[\d\s-]{8,}\d)/g, (match) => {
      const digits = match.replace(/\D/g, "");
      return digits.length >= 10 ? "[contact hidden]" : match;
    })
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link removed]")
    .trim()
    .slice(0, maxLength);
}

export function clampText(value: string, maxLength: number): string {
  const clean = value.trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength - 1).trimEnd()}…` : clean;
}

/**
 * Extracts a JSON object from a model reply that may include code fences or
 * short prose. Returns null instead of throwing so callers can repair.
 */
export function parseJsonLoose(raw: string): unknown {
  const text = raw.trim();
  const unfenced = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const candidates = [unfenced, text];
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start >= 0 && end > start) candidates.push(unfenced.slice(start, end + 1));
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // Try the next candidate.
    }
  }
  return null;
}

/** Formats a budget without relying on the browser locale. */
export function formatRupees(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString("en-IN")}`;
}

/** Turns a 24-hour time into a friendly label, e.g. "22:30" -> "10:30 PM". */
export function friendlyTime(value: string | undefined): string {
  if (!value) return "";
  const [hoursRaw, minutes] = value.split(":");
  const hours = Number(hoursRaw);
  if (!Number.isFinite(hours) || !minutes) return value;
  const suffix = hours >= 12 ? "PM" : "AM";
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return `${display}:${minutes} ${suffix}`;
}

export function friendlyDate(value: string | undefined): string {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function firstWord(value: string, maxLength = 60): string {
  const word = value.trim().split(/\s+/)[0] ?? "";
  return clampText(word || "Student", maxLength);
}
