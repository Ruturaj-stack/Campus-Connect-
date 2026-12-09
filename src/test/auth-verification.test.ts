import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanAuthUrl,
  completeVerificationSession,
  parseAuthCallbackParams,
} from "@/lib/auth-verification";

const mockAuth = vi.hoisted(() => ({
  getSession: vi.fn(),
  verifyOtp: vi.fn(),
  setSession: vi.fn(),
  exchangeCodeForSession: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: mockAuth },
}));

describe("parseAuthCallbackParams", () => {
  it("parses implicit signup hash tokens", () => {
    const parsed = parseAuthCallbackParams(
      "",
      "#access_token=abc.def.ghi&refresh_token=ref123&type=signup",
    );
    expect(parsed).toMatchObject({
      accessToken: "abc.def.ghi",
      refreshToken: "ref123",
      type: "signup",
      isRecovery: false,
      hasAuthParams: true,
    });
  });

  it("parses PKCE code and token_hash query parameters", () => {
    const pkce = parseAuthCallbackParams("?code=pkce-123", "");
    expect(pkce).toMatchObject({ code: "pkce-123", hasAuthParams: true, isRecovery: false });

    const otp = parseAuthCallbackParams("?token_hash=th-999&type=email", "");
    expect(otp).toMatchObject({
      tokenHash: "th-999",
      type: "email",
      hasAuthParams: true,
      isRecovery: false,
    });
  });

  it("flags password recovery links separately", () => {
    const parsed = parseAuthCallbackParams("", "#access_token=tok&type=recovery");
    expect(parsed.isRecovery).toBe(true);
  });

  it("extracts error descriptions from query or hash", () => {
    const parsed = parseAuthCallbackParams(
      "",
      "#error=access_denied&error_description=Email+link+is+invalid+or+has+expired",
    );
    expect(parsed.error).toBe("access_denied");
    expect(parsed.errorDescription).toBe("Email link is invalid or has expired");
    expect(parsed.hasAuthParams).toBe(true);
  });
});

describe("completeVerificationSession", () => {
  const fakeSession = { access_token: "tok", user: { id: "u1" } };

  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", "/auth/callback");
  });

  it("returns existing session when detectSessionInUrl already hydrated it", async () => {
    window.history.replaceState(
      {},
      "",
      "/auth/callback#access_token=tok&refresh_token=ref&type=signup",
    );
    mockAuth.getSession.mockResolvedValue({ data: { session: fakeSession } });

    const res = await completeVerificationSession();
    expect(res).toEqual({ session: fakeSession, verified: true, errorMessage: null });
    expect(mockAuth.exchangeCodeForSession).not.toHaveBeenCalled();
    expect(mockAuth.setSession).not.toHaveBeenCalled();
  });

  it("verifies token_hash OTP links when no session exists yet", async () => {
    window.history.replaceState({}, "", "/auth/callback?token_hash=hash123&type=signup");
    mockAuth.getSession.mockResolvedValue({ data: { session: null } });
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: fakeSession }, error: null });

    const res = await completeVerificationSession();
    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ token_hash: "hash123", type: "signup" });
    expect(res).toEqual({ session: fakeSession, verified: true, errorMessage: null });
  });

  it("exchanges PKCE code when not yet hydrated", async () => {
    window.history.replaceState({}, "", "/auth/callback?code=code-abc");
    mockAuth.getSession.mockResolvedValue({ data: { session: null } });
    mockAuth.exchangeCodeForSession.mockResolvedValue({
      data: { session: fakeSession },
      error: null,
    });

    const res = await completeVerificationSession();
    expect(mockAuth.exchangeCodeForSession).toHaveBeenCalledWith("code-abc");
    expect(res).toEqual({ session: fakeSession, verified: true, errorMessage: null });
  });

  it("returns error message when URL contains an error", async () => {
    window.history.replaceState(
      {},
      "",
      "/auth/callback#error=access_denied&error_description=Link+expired",
    );

    const res = await completeVerificationSession();
    expect(res).toEqual({ session: null, verified: false, errorMessage: "Link expired" });
    expect(mockAuth.getSession).not.toHaveBeenCalled();
  });

  it("cleans auth tokens and errors from the URL", () => {
    window.history.replaceState(
      {},
      "",
      "/auth/callback?code=abc&keep=1#access_token=secret&type=signup",
    );
    cleanAuthUrl();
    expect(window.location.pathname).toBe("/auth/callback");
    expect(window.location.search).toBe("?keep=1");
    expect(window.location.hash).toBe("");
  });
});
