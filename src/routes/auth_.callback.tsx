import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/features/account";
import { cleanAuthUrl, completeVerificationSession } from "@/lib/auth-verification";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/auth_/callback")({
  ssr: false,
  head: () => pageHead("Verifying email", `Completing your ${BRAND_NAME} sign-in.`),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const { user, ready } = useAccount();
  const [error, setError] = useState("");
  const redirected = useRef(false);

  const finishToDashboard = (showToast = true) => {
    if (redirected.current) return;
    redirected.current = true;
    cleanAuthUrl();
    if (showToast) toast.success("Email verified successfully. Welcome!");
    void navigate({ to: "/dashboard", replace: true });
  };

  useEffect(() => {
    let active = true;

    completeVerificationSession()
      .then((result) => {
        if (!active) return;
        cleanAuthUrl();
        if (result.errorMessage) {
          setError(result.errorMessage);
          return;
        }
        if (result.session) {
          finishToDashboard(true);
          return;
        }
        if (!user) {
          setError("This verification link is invalid or has already expired.");
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not verify your email.");
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  useEffect(() => {
    if (ready && user && !error) {
      finishToDashboard(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, user, error, navigate]);

  return (
    <main className="container content-page">
      <div className="auth-form mx-auto max-w-md text-center">
        <span className="eyebrow">EMAIL VERIFICATION</span>
        {error ? (
          <>
            <h1>Could not verify your email.</h1>
            <p className="text-muted-foreground">{error}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Button asChild>
                <Link to="/auth">Back to login</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/dashboard">Go to dashboard</Link>
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-4 flex justify-center">
              <LoaderCircle className="h-8 w-8 animate-spin text-primary" />
            </div>
            <h1>Verifying your email…</h1>
            <p className="text-muted-foreground">
              Signing you in automatically and taking you to your dashboard.
            </p>
          </>
        )}
      </div>
    </main>
  );
}
