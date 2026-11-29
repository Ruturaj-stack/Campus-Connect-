import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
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
    <main className="container content-page">
      <div className="auth-form">
        <span className="eyebrow">A FRESH START</span>
        <h1>Set a new password.</h1>
        {recovery && !done ? (
          <form onSubmit={submit}>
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
            />
            <label className="field-label" htmlFor="confirm-password">
              Confirm password
            </label>
            <input
              className="field"
              id="confirm-password"
              name="confirm"
              type="password"
              minLength={8}
              required
            />
            <Button className="submit" disabled={busy}>
              Update password
            </Button>
          </form>
        ) : !done ? (
          <p>Open this page using the password reset link in your email.</p>
        ) : null}
        {message && <p role="status">{message}</p>}
        <Button asChild variant="outline">
          <Link to="/auth">Back to sign in</Link>
        </Button>
      </div>
    </main>
  );
}
