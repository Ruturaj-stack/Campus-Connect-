import { describe, expect, it, vi } from "vitest";
import {
  callGeminiGenerateContent,
  LlmConfigError,
  LlmHttpError,
  LlmNetworkError,
  isOverloadError,
} from "./llm-call.server";

function jsonResponse(body: Record<string, unknown> = { candidates: [{ content: { parts: [{ text: "ok" }] } }] }, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    ...(init.headers ? { headers: init.headers } : {}),
  });
}

function noSleep() {
  return vi.fn(async () => {});
}

const base = {
  endpoint: "https://example.test/v1beta/models",
  model: "primary-model",
  apiKey: "test-key-not-real",
  body: { contents: [] },
  timeoutMs: 60_000,
};

describe("callGeminiGenerateContent", () => {
  it("succeeds on first attempt", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse());
    const result = await callGeminiGenerateContent({ ...base, fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep() });
    expect(result.attempts).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("retries once on 503 then succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, { status: 503 }))
      .mockResolvedValueOnce(jsonResponse());
    const result = await callGeminiGenerateContent({ ...base, fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep() });
    expect(result.attempts).toBe(2);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("uses fallback model after repeated 503 on primary", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse({}, { status: 503 }));
    // primary: 3 attempts + fallback: 1 success
    fetchImpl.mockResolvedValueOnce(jsonResponse({}, { status: 503 }));
    fetchImpl.mockResolvedValueOnce(jsonResponse({}, { status: 503 }));
    fetchImpl.mockResolvedValueOnce(jsonResponse({}, { status: 503 }));
    fetchImpl.mockResolvedValueOnce(jsonResponse());
    const result = await callGeminiGenerateContent({
      ...base,
      fallbackModel: "fallback-model",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      sleep: noSleep(),
    });
    expect(result.modelUsed).toBe("fallback-model");
    expect(result.attempts).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    expect(String(fetchImpl.mock.calls[3]?.[0])).toContain("/fallback-model:");
  });

  it("fails fast on 401 without retry", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, { status: 401 }));
    await expect(
      callGeminiGenerateContent({ ...base, fetchImpl: fetchImpl as unknown as typeof fetch, sleep: noSleep() }),
    ).rejects.toBeInstanceOf(LlmHttpError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("stops when the time budget is nearly used up", async () => {
    let now = 0;
    const fetchImpl = vi.fn(async () => jsonResponse({}, { status: 503 }));
    await expect(
      callGeminiGenerateContent({
        ...base,
        timeoutMs: 1400,
        fetchImpl: fetchImpl as unknown as typeof fetch,
        sleep: vi.fn(async () => { now += 1000; }), // one retry consumes the budget
        now: () => now,
      }),
    ).rejects.toThrow();
    // After the first retry delay, the second request should not be made.
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("honors Retry-After header", async () => {
    const sleep = vi.fn(async () => {});
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({}, { status: 503, headers: { "retry-after": "0.05" } }),
      )
      .mockResolvedValueOnce(jsonResponse());
    await callGeminiGenerateContent({ ...base, fetchImpl: fetchImpl as unknown as typeof fetch, sleep });
    expect(sleep).toHaveBeenCalledTimes(1);
    expect((sleep.mock.calls[0] as unknown as [number])?.[0]).toBeLessThan(500);
  });

  it("classifies overload errors", () => {
    expect(isOverloadError(new LlmHttpError(503, "x", null))).toBe(true);
    expect(isOverloadError(new LlmHttpError(429, "x", null))).toBe(true);
    expect(isOverloadError(new LlmNetworkError("x"))).toBe(false);
  });
});
