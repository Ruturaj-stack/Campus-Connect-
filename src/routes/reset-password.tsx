import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Set a new password", `Securely set a new ${BRAND_NAME} password.`),
  component: Reset,
});

function Reset() {
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setRecovery(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password"));
    if (password !== f.get("confirm")) {
      setMessage("Passwords don't match. Please try again.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    setMessage(error?.message ?? "Your password has been updated.");
    setDone(!error);
  }
  return (
    <main className="container py-12 md:py-16">
      <div className="mx-auto max-w-[520px] rounded-[16px] border border-border bg-card p-6 shadow-none md:p-8">
        <span className="eyebrow">ACCOUNT RECOVERY</span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.01em] md:text-4xl">
          Set a new password
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Choose a password you'll remember. You'll use it to log back into {BRAND_NAME}.
        </p>

        {recovery && !done ? (
          <form onSubmit={submit} className="mt-6">
            <label className="field-label" htmlFor="new-password">
              New password
            </label>
            <input
              className="field"
              id="new-password"
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
            <label className="field-label" htmlFor="confirm-password">
              Confirm new password
            </label>
            <input
              className="field"
              id="confirm-password"
              name="confirm"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              placeholder="Type it once more"
            />
            {message && (
              <div className="form-feedback mt-4" role="status">
                {message}
              </div>
            )}
            <Button className="mt-6 w-full" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle className="animate-spin" /> Updating password...
                </>
              ) : (
                "Update password"
              )}
            </Button>
          </form>
        ) : !done ? (
          <div className="mt-6 rounded-[12px] border border-border bg-secondary/50 px-4 py-4 text-sm text-muted-foreground">
            Open this page from the password reset link in your email. If the link expired, request
            a new one from the login page.
          </div>
        ) : (
          <div
            className="mt-6 rounded-[12px] border border-[#B9DCD6] bg-[#EAF7F4] px-4 py-4 text-sm text-[#0E5E59] dark:border-[#2D5E5D] dark:bg-[#163838] dark:text-[#BFEDEA]"
            role="status"
          >
            {message}
          </div>
        )}

        <div className="mt-6">
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link to="/auth">Back to log in</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
