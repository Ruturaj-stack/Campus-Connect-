import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, LoaderCircle, Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/campus";
import home from "@/assets/campus-home.asset.json";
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
  const [show, setShow] = useState(false);
  const navigate = useNavigate();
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
    <main className="auth-layout">
      <div className="auth-image">
        <img src={home.url} alt="A welcoming apartment for your next chapter" />
        <div className="auth-image-text">
          <span className="hero-eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
          <h2>
            Find your space.
            <br />
            Find your people.
          </h2>
        </div>
      </div>
      <div className="auth-form reveal">
        <span className="eyebrow">WELCOME TO CAMPUSCONNECT</span>
        <h1>
          {mode === "login"
            ? "Good to see you."
            : mode === "signup"
              ? "Make yourself at home."
              : "A fresh start."}
        </h1>
        <p>
          {mode === "login"
            ? "Your space, your connections, your next chapter."
            : mode === "signup"
              ? "Join as a student or property owner. Choose your account after confirming your email."
              : "We’ll send you a link to reset your password."}
        </p>
        <form onSubmit={submit}>
          {mode === "signup" && (
            <>
              <label className="field-label" htmlFor="auth-name">
                Full name
              </label>
              <input className="field" id="auth-name" name="name" required autoComplete="name" />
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
          />
          {mode !== "forgot" && (
            <>
              <label className="field-label" htmlFor="auth-password">
                Password
              </label>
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
                  className="absolute right-1 top-1"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </>
          )}
          {mode === "login" && (
            <Button
              variant="link"
              type="button"
              className="px-0 text-xs"
              onClick={() => {
                setMode("forgot");
                setMessage("");
              }}
            >
              Forgot your password?
            </Button>
          )}
          {message && (
            <div className="form-feedback" role="status">
              {message}
            </div>
          )}
          <Button className="submit" disabled={busy}>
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
        <p>
          {mode === "login"
            ? "New around here? "
            : mode === "signup"
              ? "Already part of the community? "
              : ""}
          <Button
            variant="link"
            className="px-1 text-xs"
            onClick={() => {
              setMode(mode === "login" ? "signup" : "login");
              setMessage("");
            }}
          >
            {mode === "login" ? "Get started" : "Back to log in"}
          </Button>
        </p>
        <p className="mt-8">
          By creating an account, you agree to our{" "}
          <Link to="/privacy" className="underline">
            privacy & safety principles
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
