import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Lock,
  Eye,
  EyeOff,
  LoaderCircle,
  ShieldCheck,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/campus";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Reset your password", "Securely set a new CampusConnect password."),
  component: Reset,
});

function Reset() {
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setRecovery(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password !== f.get("confirm")) {
      setMessage("Your passwords don’t match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    setMessage(error?.message ?? "Your password has been updated.");
    setDone(!error);
  }

  return (
    <div className="container flex min-h-[70vh] items-center justify-center py-16">
      <div className="w-full max-w-md rounded-[16px] border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-[16px] border border-border bg-[var(--tint)] text-[var(--primary-strong)]">
          {done ? <CheckCircle2 className="h-6 w-6" /> : <ShieldCheck className="h-6 w-6" />}
        </span>
        <h1 className="mt-5 text-2xl font-bold tracking-[-0.01em] text-foreground">
          {done ? "You're all set." : "Set a new password."}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {done
            ? "Your password has been updated — sign in to pick up where you left off."
            : "Choose something memorable and at least 8 characters long."}
        </p>

        {recovery && !done ? (
          <form onSubmit={submit} className="mt-6">
            <label className="field-label" htmlFor="new-password">
              New password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="field pl-9 pr-12"
                id="new-password"
                name="password"
                type={show ? "text" : "password"}
                minLength={8}
                autoComplete="new-password"
                required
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

            <label className="field-label mt-4" htmlFor="confirm-password">
              Confirm password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="field pl-9"
                id="confirm-password"
                name="confirm"
                type={show ? "text" : "password"}
                minLength={8}
                autoComplete="new-password"
                required
              />
            </div>

            {message && (
              <div className="form-feedback mt-4" role="status">
                {message}
              </div>
            )}

            <Button className="mt-5 w-full" size="lg" disabled={busy}>
              {busy ? <LoaderCircle className="animate-spin" /> : "Update password"}
            </Button>
          </form>
        ) : !done ? (
          <div className="mt-5 rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
            Open this page using the password reset link in your email. If it has expired, request a
            new one from the sign-in screen.
          </div>
        ) : (
          <Button asChild className="mt-6 w-full" size="lg">
            <Link to="/auth">Back to sign in</Link>
          </Button>
        )}

        {recovery && !done ? (
          <Button asChild variant="ghost" className="mt-2 w-full">
            <Link to="/auth">
              <ArrowLeft className="h-4 w-4" />
              Back to sign in
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
