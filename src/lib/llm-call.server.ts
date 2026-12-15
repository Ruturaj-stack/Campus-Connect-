/**
 * Shared Gemini generateContent caller with retry/backoff and optional fallback.
 * Server-only. Never logs request bodies or API keys.
 */

export type LlmCallOptions = {
  /** Full generateContent URL base, e.g. https://generativelanguage.googleapis.com/v1beta/models */
  endpoint: string;
  /** Primary model id (without "models/" prefix). */
  model: string;
  /** Optional fallback model id used once when primary exhausts 503/429 retries. */
  fallbackModel?: string | undefined;
  apiKey: string;
  body: Record<string, unknown>;
  /** Total wall-clock budget in ms (including retries). */
  timeoutMs: number;
  /** Per-request fetch timeout cap in ms. */
  perRequestTimeoutMs?: number;
  /** Label for logs (e.g. "concierge" / "chat"). */
  label?: string;
  /** For tests: override sleep. */
  sleep?: (ms: number) => Promise<void>;
  /** For tests: override fetch. */
  fetchImpl?: typeof fetch;
  /** For tests: override now(). */
  now?: () => number;
};

export type LlmCallResult = {
  response: Response;
  modelUsed: string;
  attempts: number;
};

export class LlmHttpError extends Error {
  readonly status: number;
  readonly retryAfterMs: number | null;
  readonly detail: string;
  constructor(status: number, message: string, retryAfterMs: number | null, detail = "") {
    super(message);
    this.name = "LlmHttpError";
    this.status = status;
    this.retryAfterMs = retryAfterMs;
    this.detail = detail;
  }
}

export class LlmNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmNetworkError";
  }
}

export class LlmConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmConfigError";
  }
}

const RETRYABLE_STATUSES = new Set([429, 503]);
const MAX_ATTEMPTS = 3;
const BASE_DELAYS_MS = [1000, 2000, 4000];
const MIN_REMAINING_MS = 1200;

function jitter(ms: number): number {
  // +/- 25% jitter to avoid a thundering herd.
  const delta = ms * 0.25;
  return Math.max(0, Math.round(ms - delta + Math.random() * delta * 2));
}

function parseRetryAfterMs(value: string | null, now: number): number | null {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.round(seconds * 1000);
  const date = Date.parse(value);
  if (Number.isFinite(date)) return Math.max(0, date - now);
  return null;
}

function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUSES.has(status);
}

function isTerminalClientError(error: unknown): boolean {
  return (
    error instanceof LlmHttpError &&
    (error.status === 400 || error.status === 401 || error.status === 403)
  );
}

function isNetworkError(error: unknown): boolean {
  if (error instanceof LlmNetworkError) return true;
  if (error instanceof TypeError) return true;
  if (error instanceof Error) {
    const name = error.name.toLowerCase();
    return name === "aborterror" || name === "timeouterror";
  }
  return false;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readDetail(response: Response): Promise<string> {
  return await response.text().catch(() => "");
}

function modelLabel(model: string): string {
  return model.replace(/^models\//, "");
}

export async function callGeminiGenerateContent(options: LlmCallOptions): Promise<LlmCallResult> {
  const {
    endpoint,
    model,
    fallbackModel,
    apiKey,
    body,
    timeoutMs,
    perRequestTimeoutMs = 30_000,
    label = "llm",
    sleep = sleepMs,
    fetchImpl = fetch,
    now = () => Date.now(),
  } = options;

  const deadline = now() + Math.max(0, timeoutMs);
  const primary = modelLabel(model);
  const fallback = fallbackModel ? modelLabel(fallbackModel) : "";
  const models: string[] = [primary];
  if (fallback && fallback !== primary) models.push(fallback);

  let lastError: unknown = null;
  let overloadExhausted = false;

  for (let modelIndex = 0; modelIndex < models.length; modelIndex++) {
    const currentModel = models[modelIndex]!;
    overloadExhausted = false;
    lastError = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const remaining = deadline - now();
      if (remaining < MIN_REMAINING_MS) {
        throw lastError ?? new LlmNetworkError("LLM time budget exhausted.");
      }

      const requestTimeout = Math.max(1000, Math.min(perRequestTimeoutMs, remaining - 200));
      const baseDelay = BASE_DELAYS_MS[attempt - 1] ?? 4000;

      try {
        const response = await fetchImpl(`${endpoint}/${currentModel}:generateContent`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(requestTimeout),
        });

        if (response.ok) {
          return { response, modelUsed: currentModel, attempts: attempt };
        }

        const detail = await readDetail(response);
        const retryAfterMs = parseRetryAfterMs(response.headers.get("retry-after"), now());
        const error = new LlmHttpError(
          response.status,
          `LLM HTTP ${response.status}`,
          retryAfterMs,
          detail,
        );
        lastError = error;

        // Bad request / bad key / forbidden: fail fast, no fallback.
        if (isTerminalClientError(error) || !isRetryableStatus(error.status)) {
          throw error;
        }

        if (attempt >= MAX_ATTEMPTS) {
          overloadExhausted = true;
          console.warn(
            `[${label}] ${error.status} on ${currentModel}, exhausted retries (${attempt}/${MAX_ATTEMPTS})`,
          );
          break;
        }

        const delay = Math.min(
          jitter(retryAfterMs ?? baseDelay),
          Math.max(0, deadline - now() - 500),
        );
        console.warn(
          `[${label}] ${error.status} on ${currentModel}, retrying (${attempt + 1}/${MAX_ATTEMPTS})`,
        );
        if (delay > 0) await sleep(delay);
        continue;
      } catch (error) {
        if (error instanceof LlmHttpError) {
          if (isTerminalClientError(error) || !isRetryableStatus(error.status)) throw error;
          lastError = error;
          if (attempt >= MAX_ATTEMPTS) {
            overloadExhausted = true;
            console.warn(
              `[${label}] ${error.status} on ${currentModel}, exhausted retries (${attempt}/${MAX_ATTEMPTS})`,
            );
            break;
          }
        } else {
          if (!isNetworkError(error)) throw error;
          lastError =
            error instanceof LlmNetworkError
              ? error
              : new LlmNetworkError("LLM network request failed.");
          if (attempt >= MAX_ATTEMPTS) {
            console.warn(
              `[${label}] network error on ${currentModel}, exhausted retries (${attempt}/${MAX_ATTEMPTS})`,
            );
            break;
          }
        }

        const delay = Math.min(jitter(baseDelay), Math.max(0, deadline - now() - 500));
        const status = error instanceof LlmHttpError ? error.status : "network";
        console.warn(
          `[${label}] ${status} on ${currentModel}, retrying (${attempt + 1}/${MAX_ATTEMPTS})`,
        );
        if (delay > 0) await sleep(delay);
      }
    }

    // Fallback is only for overload/rate-limit exhaustion on the primary model.
    const hasFallback = modelIndex < models.length - 1;
    if (hasFallback && overloadExhausted && isRetryableStatus((lastError as LlmHttpError).status)) {
      console.warn(`[${label}] falling back to ${models[modelIndex + 1]}`);
      continue;
    }
    break;
  }

  throw lastError ?? new LlmNetworkError("LLM request failed.");
}

export function isOverloadError(error: unknown): boolean {
  return error instanceof LlmHttpError && (error.status === 429 || error.status === 503);
}

export function isRateLimitError(error: unknown): boolean {
  return error instanceof LlmHttpError && error.status === 429;
}

export function isUnavailableError(error: unknown): boolean {
  return error instanceof LlmHttpError && error.status === 503;
}

export function isAuthConfigError(error: unknown): boolean {
  return error instanceof LlmHttpError && (error.status === 401 || error.status === 403);
}

export function isBadRequestError(error: unknown): boolean {
  return error instanceof LlmHttpError && error.status === 400;
}
