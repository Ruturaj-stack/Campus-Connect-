import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/campus";

const ConciergePage = lazy(() => import("@/features/concierge"));

function ConciergeFallback() {
  return (
    <main className="container content-page" aria-busy="true">
      <div aria-hidden="true">
        <span className="eyebrow">Move Concierge</span>
        <div className="mt-3 h-10 w-full max-w-xl animate-pulse rounded-[10px] bg-secondary" />
        <div className="mt-3 h-4 w-full max-w-2xl animate-pulse rounded-full bg-secondary" />
        <div className="mt-2 h-4 w-4/5 max-w-xl animate-pulse rounded-full bg-secondary" />
        <div className="mt-8 h-80 animate-pulse rounded-[16px] bg-secondary" />
      </div>
      <p className="mt-4 text-sm text-muted-foreground">Loading Move Concierge…</p>
    </main>
  );
}

export const Route = createFileRoute("/concierge")({
  head: () =>
    pageHead(
      "Plan my move",
      "Move Concierge plans approved rooms near NMITD with real monthly costs, commute notes, roommate overlaps, enquiry drafts and safety checklists.",
    ),
  component: () => (
    <Suspense fallback={<ConciergeFallback />}>
      <ConciergePage />
    </Suspense>
  ),
});
