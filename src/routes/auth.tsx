import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowUpRight,
  LoaderCircle,
  Eye,
  EyeOff,
  Mail,
  Lock,
  UserRound,
  ShieldCheck,
  Calculator,
  Users,
  Sparkles,
} from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/campus";

export const Route = createFileRoute("/auth")({
  head: () =>
    pageHead(
      "Welcome to your next chapter",
      "Create your CampusConnect student or property owner account, or sign in to your space.",
    ),
  component: Auth,
});

function Auth() {
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [show, setShow] = useState(false);
  const navigate = useNavigate();

  const schema = z.object({
    email: z.string().email("Enter a valid email address"),
    password: mode === "forgot" ? z.string() : z.string().min(8, "Use at least 8 characters"),
  });

  function switchMode(next: "login" | "signup" | "forgot") {
    setMode(next);
    setMessage("");
    setErrors({});
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setErrors({});
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const check = schema.safeParse({ email, password });
    if (!check.success) {
      const fieldErrors: { email?: string; password?: string } = {};
      for (const issue of check.error.issues) {
        const key = issue.path[0];
        if (key === "email" && !fieldErrors.email) fieldErrors.email = issue.message;
        if (key === "password" && !fieldErrors.password) fieldErrors.password = issue.message;
      }
      setErrors(fieldErrors);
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
            emailRedirectTo: window.location.origin,
            data: { full_name: String(form.get("name") ?? "") },
          },
        });
        if (error) throw error;
        if (data.session) await navigate({ to: "/dashboard" });
        else setMessage("Check your email to confirm your account, then sign in.");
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
    <div className="auth-layout">
      <div className="auth-image">
        <div className="auth-image-text">
          <span className="eyebrow text-white/70">Built around NMITD</span>
          <h2>
            Find your space.
            <br />
            Find your people.
          </h2>
          <p>A calmer way to find a room and a roommate near campus, with the details upfront.</p>
          <div className="auth-benefits">
            <span>
              <ShieldCheck /> Every listing reviewed before it goes live
            </span>
            <span>
              <Calculator /> Clear rent, deposit, and rules upfront
            </span>
            <span>
              <Users /> Roommate matching by real preferences
            </span>
          </div>
        </div>
      </div>

      <div className="auth-form">
        <span className="eyebrow">Welcome to CampusConnect</span>
        <h1>
          {mode === "login"
            ? "Welcome back."
            : mode === "signup"
              ? "Create your account."
              : "A fresh start."}
        </h1>
        <p>
          {mode === "login"
            ? "Sign in to save rooms, message owners, and manage your listings."
            : mode === "signup"
              ? "Join as a student or property owner. Choose your account after confirming your email."
              : "We'll send you a link to reset your password."}
        </p>

        {mode !== "forgot" ? (
          <div className="mb-5 mt-6 inline-flex rounded-full border border-border bg-surface p-1">
            {(["login", "signup"] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={mode === option}
                onClick={() => switchMode(option)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  mode === option
                    ? "bg-[var(--tint)] text-[var(--primary-strong)] ring-1 ring-[var(--border)]"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {option === "login" ? "Log in" : "Create account"}
              </button>
            ))}
          </div>
        ) : null}

        <form onSubmit={submit} noValidate>
          {mode === "signup" && (
            <>
              <label className="field-label" htmlFor="auth-name">
                Full name
              </label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  className="field pl-9"
                  id="auth-name"
                  name="name"
                  required
                  autoComplete="name"
                  placeholder="Asha Rao"
                />
              </div>
            </>
          )}

          <label className="field-label" htmlFor="auth-email">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              className="field pl-9"
              id="auth-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "auth-email-error" : undefined}
            />
          </div>
          {errors.email ? (
            <p id="auth-email-error" className="mt-1.5 text-xs text-destructive" role="alert">
              {errors.email}
            </p>
          ) : null}

          {mode !== "forgot" && (
            <>
              <label className="field-label" htmlFor="auth-password">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  className="field pl-9 pr-12"
                  id="auth-password"
                  name="password"
                  type={show ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder="At least 8 characters"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "auth-password-error" : undefined}
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password ? (
                <p
                  id="auth-password-error"
                  className="mt-1.5 text-xs text-destructive"
                  role="alert"
                >
                  {errors.password}
                </p>
              ) : null}
            </>
          )}

          {mode === "login" && (
            <div className="mt-2 text-right">
              <button
                type="button"
                className="text-xs font-medium text-[var(--primary-strong)] hover:underline"
                onClick={() => switchMode("forgot")}
              >
                Forgot your password?
              </button>
            </div>
          )}

          {message && (
            <div className="form-feedback" role="status">
              {message}
            </div>
          )}

          <Button className="submit" size="lg" disabled={busy}>
            {busy ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <>
                {mode === "login"
                  ? "Log in"
                  : mode === "signup"
                    ? "Create my account"
                    : "Send reset link"}
                <ArrowUpRight />
              </>
            )}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm">
          {mode === "login" ? (
            <>
              New around here?{" "}
              <button
                type="button"
                className="font-semibold text-[var(--primary-strong)] hover:underline"
                onClick={() => switchMode("signup")}
              >
                Get started
              </button>
            </>
          ) : (
            <>
              Already part of the community?{" "}
              <button
                type="button"
                className="font-semibold text-[var(--primary-strong)] hover:underline"
                onClick={() => switchMode("login")}
              >
                Back to log in
              </button>
            </>
          )}
        </p>

        <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
          <span>
            By creating an account, you agree to our{" "}
            <Link to="/privacy" className="underline hover:text-foreground">
              privacy &amp; safety principles
            </Link>
            . We never ask you to pay through the platform.
          </span>
        </p>
      </div>
    </div>
  );
}
