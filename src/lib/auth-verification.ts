import type { EmailOtpType, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export interface ParsedAuthCallback {
  accessToken: string | null;
  refreshToken: string | null;
  code: string | null;
  tokenHash: string | null;
  type: string | null;
  error: string | null;
  errorDescription: string | null;
  isRecovery: boolean;
  hasAuthParams: boolean;
}

const EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "magiclink",
  "email_change",
  "invite",
]);

export function parseAuthCallbackParams(search: string, hash: string): ParsedAuthCallback {
  const query = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);

  const get = (key: string) => query.get(key) ?? hashParams.get(key);

  const accessToken = hashParams.get("access_token") ?? query.get("access_token");
  const refreshToken = hashParams.get("refresh_token") ?? query.get("refresh_token");
  const code = query.get("code");
  const tokenHash = get("token_hash");
  const type = get("type");
  const error = get("error");
  const errorDescription = get("error_description");
  const isRecovery = type === "recovery";
  const hasAuthParams = Boolean(accessToken || code || tokenHash || error || errorDescription);

  return {
    accessToken,
    refreshToken,
    code,
    tokenHash,
    type,
    error,
    errorDescription,
    isRecovery,
    hasAuthParams,
  };
}

export function cleanAuthUrl() {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  for (const key of [
    "code",
    "token_hash",
    "type",
    "access_token",
    "refresh_token",
    "error",
    "error_code",
    "error_description",
  ]) {
    url.searchParams.delete(key);
  }
  url.hash = "";
  const clean = `${url.pathname}${url.search}`;
  window.history.replaceState(window.history.state, "", clean || "/");
}

export async function completeVerificationSession(): Promise<{
  session: Session | null;
  verified: boolean;
  errorMessage: string | null;
}> {
  if (typeof window === "undefined") {
    return { session: null, verified: false, errorMessage: null };
  }

  const parsed = parseAuthCallbackParams(window.location.search, window.location.hash);

  if (parsed.error || parsed.errorDescription) {
    return {
      session: null,
      verified: false,
      errorMessage: parsed.errorDescription ?? parsed.error ?? "Email verification failed.",
    };
  }

  if (parsed.isRecovery) {
    return { session: null, verified: false, errorMessage: null };
  }

  // Let supabase-js finish its built-in detectSessionInUrl initialization first
  // so we never double-exchange a single-use PKCE code.
  const initial = await supabase.auth.getSession();
  if (initial.data.session) {
    const isVerification =
      parsed.hasAuthParams ||
      parsed.type === "signup" ||
      parsed.type === "email" ||
      parsed.type === "magiclink";
    return {
      session: initial.data.session,
      verified: isVerification,
      errorMessage: null,
    };
  }

  if (parsed.tokenHash && parsed.type && EMAIL_OTP_TYPES.has(parsed.type as EmailOtpType)) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: parsed.tokenHash,
      type: parsed.type as EmailOtpType,
    });
    if (error) {
      return { session: null, verified: false, errorMessage: error.message };
    }
    return {
      session: data.session,
      verified: Boolean(data.session),
      errorMessage: data.session
        ? null
        : "Verification succeeded, please try opening the link again.",
    };
  }

  if (parsed.accessToken && parsed.refreshToken) {
    const { data, error } = await supabase.auth.setSession({
      access_token: parsed.accessToken,
      refresh_token: parsed.refreshToken,
    });
    if (error) {
      return { session: null, verified: false, errorMessage: error.message };
    }
    return {
      session: data.session,
      verified: Boolean(data.session),
      errorMessage: null,
    };
  }

  if (parsed.code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(parsed.code);
    if (error) {
      return { session: null, verified: false, errorMessage: error.message };
    }
    return {
      session: data.session,
      verified: Boolean(data.session),
      errorMessage: null,
    };
  }

  return { session: null, verified: false, errorMessage: null };
}
