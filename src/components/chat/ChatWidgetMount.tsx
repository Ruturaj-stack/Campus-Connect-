import { lazy, Suspense } from "react";
import { useLocation } from "@tanstack/react-router";
import { useAccount } from "@/features/account";

const ChatWidget = lazy(() => import("./ChatWidget"));

export function ChatWidgetMount() {
  const { user, ready } = useAccount();
  const location = useLocation();

  if (!ready || !user) return null;
  if (location.pathname.startsWith("/auth") || location.pathname.startsWith("/reset-password")) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <ChatWidget userId={user.id} />
    </Suspense>
  );
}
