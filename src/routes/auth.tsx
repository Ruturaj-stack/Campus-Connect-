import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, LoaderCircle, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/features/account";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/auth")({
  head: () =>
    pageHead(
      "Log in or create an account",
      `Create your ${BRAND_NAME} student or property owner account, or sign in to your space.`,
    ),
  component: Auth,
});

function Auth() {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [show, setShow] = useState(false);
  const { user, ready } = useAccount();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && user) {
      void navigate({ to: "/dashboard", replace: true });
    }
  }, [ready, user, navigate]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const schema = z.object({
      email: z.string().email(),
      password: mode === "forgot" ? z.string() : z.string().min(8, "Use at least 8 characters"),
    });
    const check = schema.safeParse({ email, password });
    if (!check.success) {
      setMessage(check.error.issues[0]?.message ?? "Check your details");
      return;
    }
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + "/reset-password",
        });
        if (error) throw error;
        setMessage("Check your inbox for a password reset link.");
      } else if (mode === "signup") {
        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: { full_name: String(form.get("name") ?? "") },
          },
        });
        if (error) throw error;
        if (data.session) await navigate({ to: "/dashboard", replace: true });
        else
          setMessage(
            "Verification email sent! Click the link in your inbox and you'll be logged in automatically.",
          );
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/dashboard" });
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-layout">
      <div className="auth-image">
        <img src="/campus-home.jpg" alt="A bright, comfortable student room near campus" />
        <div className="auth-image-text">
          <span className="hero-eyebrow">FOR NMITD STUDENTS</span>
          <h2>
            A good room.
            <br />A good start.
          </h2>
          <p className="mt-4 max-w-[360px] text-sm leading-7 text-white/85">
            Find stays near campus, meet compatible roommates, and settle in without the usual
            chaos.
          </p>
          <div className="mt-6 flex items-center gap-2 text-sm text-white/85">
            <ShieldCheck size={16} />
            <span>Reviewed listings and real student profiles</span>
          </div>
        </div>
      </div>

      <div className="auth-form reveal">
        <span className="eyebrow">{BRAND_NAME.toUpperCase()}</span>
        <h1>
          {mode === "login"
            ? "Welcome back."
            : mode === "signup"
              ? "Create your account."
              : "Reset your password."}
        </h1>
        <p className="max-w-[420px]">
          {mode === "login"
            ? "Log in to save stays, message owners, and find roommates near NMITD."
            : mode === "signup"
              ? "Join as a student or property owner. It takes a minute, and you can finish your profile after."
              : "Enter your email and we'll send you a reset link."}
        </p>

        <form onSubmit={submit} className="mt-6">
          {mode === "signup" && (
            <>
              <label className="field-label" htmlFor="auth-name">
                Full name
              </label>
              <input
                className="field"
                id="auth-name"
                name="name"
                required
                autoComplete="name"
                placeholder="Your full name"
              />
            </>
          )}

          <label className="field-label" htmlFor="auth-email">
            Email address
          </label>
          <input
            className="field"
            id="auth-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            spellCheck={false}
          />

          {mode !== "forgot" && (
            <>
              <div className="flex items-center justify-between gap-3">
                <label className="field-label" htmlFor="auth-password">
                  Password
                </label>
                {mode === "login" && (
                  <Button
                    variant="link"
                    type="button"
                    className="mt-4 h-auto px-0 text-xs"
                    onClick={() => {
                      setMode("forgot");
                      setMessage("");
                    }}
                  >
                    Forgot password?
                  </Button>
                )}
              </div>
              <div className="relative">
                <input
                  className="field pr-12"
                  id="auth-password"
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder="At least 8 characters"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </Button>
              </div>
              {mode === "signup" && (
                <p className="mb-0 mt-2 text-xs text-muted-foreground">
                  Use at least 8 characters. A mix of words and numbers works well.
                </p>
              )}
            </>
          )}

          {message && (
            <div className="form-feedback mt-4" role="status" aria-live="polite">
              {message}
            </div>
          )}

          <Button className="submit" disabled={busy}>
            {busy ? (
              <>
                <LoaderCircle className="animate-spin" />
                {mode === "login"
                  ? "Logging in..."
                  : mode === "signup"
                    ? "Creating account..."
                    : "Sending link..."}
              </>
            ) : (
              <>
                {mode === "login"
                  ? "Log in"
                  : mode === "signup"
                    ? "Create account"
                    : "Send reset link"}
                <ArrowUpRight />
              </>
            )}
          </Button>
        </form>

        <p className="text-sm text-muted-foreground">
          {mode === "login"
            ? "New here?"
            : mode === "signup"
              ? "Already have an account?"
              : "Remembered your password?"}
          <Button
            variant="link"
            className="px-1.5 text-sm"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setMessage("");
            }}
          >
            {mode === "login" ? "Create an account" : "Log in"}
          </Button>
        </p>

        <p className="mt-8 text-xs leading-6 text-muted-foreground">
          By continuing, you agree to our{" "}
          <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">
            privacy &amp; safety notes
          </Link>
          . Never pay a deposit before visiting the place.
        </p>
      </div>
    </main>
  );
}
