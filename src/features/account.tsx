import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  cleanAuthUrl,
  completeVerificationSession,
  parseAuthCallbackParams,
} from "@/lib/auth-verification";

const Account = createContext<{ user: User | null; ready: boolean }>({ user: null, ready: false });

export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const qc = useQueryClient();
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function init() {
      const path = window.location.pathname;
      const parsed = parseAuthCallbackParams(window.location.search, window.location.hash);

      // Handle email verification redirects that land on / or any non-dedicated route
      if (
        parsed.hasAuthParams &&
        !parsed.isRecovery &&
        path !== "/auth/callback" &&
        path !== "/reset-password"
      ) {
        const result = await completeVerificationSession();
        cleanAuthUrl();
        if (!active) return;
        if (result.errorMessage) {
          toast.error(result.errorMessage);
        } else if (result.session && result.verified) {
          setUser(result.session.user);
          setReady(true);
          toast.success("Email verified successfully. Welcome!");
          qc.invalidateQueries();
          router.invalidate();
          return;
        }
      }

      const { data } = await supabase.auth.getUser();
      if (!active) return;
      setUser(data.user);
      setReady(true);
    }

    void init();

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
      if (["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) {
        if (event === "SIGNED_OUT") qc.clear();
        else qc.invalidateQueries();
        router.invalidate();
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [qc, router]);

  return <Account.Provider value={{ user, ready }}>{children}</Account.Provider>;
}

export const useAccount = () => useContext(Account);
