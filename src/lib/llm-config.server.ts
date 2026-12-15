/**
 * CampusBot LLM configuration shared by the server entry and the chat server function.
 * Reads the key from the server environment only and never logs its value.
 */
export const LLM_MISSING_KEY_MESSAGE =
  "CampusBot isn't configured on this machine. Add LLM_API_KEY to your .env (see README).";

let warned = false;

/** Server-only API key for the Gemini endpoint. Returns undefined outside the server or when unset. */
export function llmApiKey(): string | undefined {
  if (typeof process === "undefined") return undefined;
  return process.env["LLM_API_KEY"] || undefined;
}

/**
 * Logs one short, key-free warning when CampusBot has no API key.
 * Safe to call from server startup and from each request; the warning is emitted once.
 */
export function warnIfLlmKeyMissing(): boolean {
  const missing = !llmApiKey();
  if (missing && !warned) {
    warned = true;
    console.warn(
      "[chat] LLM_API_KEY is missing, so CampusBot is disabled. Add it to .env and restart the dev server (see README).",
    );
  }
  return missing;
}


/** Optional fallback model used only after primary model exhausts overload/rate-limit retries. */
export function llmFallbackModel(): string | undefined {
  if (typeof process === "undefined") return undefined;
  const value = process.env["LLM_FALLBACK_MODEL"]?.trim();
  return value ? value : undefined;
}
