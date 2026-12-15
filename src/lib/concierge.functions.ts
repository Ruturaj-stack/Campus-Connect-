import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  CONCIERGE_BUSY_MESSAGE,
  CONCIERGE_GENERIC_ERROR,
  CONCIERGE_MISSING_KEY_MESSAGE,
  CONCIERGE_RATE_LIMIT_MESSAGE,
  conciergeProfileSchema,
  type ConciergeResponse,
} from "@/lib/concierge-schema";
import { llmApiKey } from "@/lib/llm-config.server";

/**
 * Move Concierge server function.
 *
 * Limits: 3 plans per 10 minutes per user, one in-flight plan per user, one
 * bounded agent loop (45s, max 6 tool rounds) per request.
 */

const RATE_LIMIT = 3;
const RATE_WINDOW_MS = 10 * 60_000;
const buckets = new Map<string, number[]>();
const activeRuns = new Set<string>();

let warnedMissingKey = false;

function pruneHits(userId: string, now: number): number[] {
  const hits = (buckets.get(userId) ?? []).filter((time) => time > now - RATE_WINDOW_MS);
  buckets.set(userId, hits);
  return hits;
}

function canPlan(userId: string): boolean {
  const now = Date.now();
  const hits = pruneHits(userId, now);
  if (buckets.size > 500) {
    for (const [key, times] of buckets) {
      if (!times.some((time) => time > now - RATE_WINDOW_MS)) buckets.delete(key);
    }
  }
  return hits.length < RATE_LIMIT;
}

function recordPlan(userId: string): void {
  const now = Date.now();
  const hits = pruneHits(userId, now);
  hits.push(now);
  buckets.set(userId, hits);
}

function configurationMessage(): string | null {
  const provider = (process.env["LLM_PROVIDER"] || "gemini").trim().toLowerCase();
  if (provider !== "gemini") {
    return "Move Concierge only supports Gemini. Set LLM_PROVIDER=gemini in your .env and restart the app.";
  }
  if (!llmApiKey()) {
    if (!warnedMissingKey) {
      warnedMissingKey = true;
      console.warn(
        "[concierge] LLM_API_KEY is missing, so Move Concierge is disabled. Add it to .env and restart the dev server.",
      );
    }
    return CONCIERGE_MISSING_KEY_MESSAGE;
  }
  return null;
}

function cleanError(error: unknown): Error {
  if (error instanceof Error) {
    const message = error.message;
    if (
      message === CONCIERGE_MISSING_KEY_MESSAGE ||
      message === CONCIERGE_RATE_LIMIT_MESSAGE ||
      message === CONCIERGE_BUSY_MESSAGE ||
      /isn't configured|can't reach the AI|taking a break|busy right now|very busy right now|wait a bit|can't help with that request/i.test(
        message,
      )
    ) {
      return new Error(message);
    }
  }
  return new Error(CONCIERGE_GENERIC_ERROR);
}

export const runConcierge = createServerFn({ method: "POST" })
  .inputValidator(conciergeProfileSchema)
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }): Promise<ConciergeResponse> => {
    const configuration = configurationMessage();
    if (configuration) {
      return { status: "not_configured", message: configuration };
    }

    if (activeRuns.has(context.userId)) {
      throw new Error(CONCIERGE_BUSY_MESSAGE);
    }
    if (!canPlan(context.userId)) {
      throw new Error(CONCIERGE_RATE_LIMIT_MESSAGE);
    }

    activeRuns.add(context.userId);
    try {
      const { runConciergeAgent } = await import("./concierge-agent.server");
      const plan = await runConciergeAgent({
        profile: data,
        userId: context.userId,
        supabase: context.supabase,
      });
      // Count only completed plans against the rate limit.
      recordPlan(context.userId);
      return { status: "ok", plan };
    } catch (error) {
      console.error(
        "[concierge] run failed",
        error instanceof Error ? error.message : "unknown",
      );
      throw cleanError(error);
    } finally {
      activeRuns.delete(context.userId);
    }
  });
