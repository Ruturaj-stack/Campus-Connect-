import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { DoorOpen, Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty } from "@/components/campus/empty";
import { CardPhotoCarousel } from "@/components/campus/photo-gallery";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import type { Row } from "@/lib/campus";

function SharedCardSkeleton() {
  return (
    <div className="property-card overflow-hidden">
      <Skeleton className="aspect-[4/3] w-full rounded-none" />
      <div className="p-5 space-y-3">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-10 w-full rounded-[12px]" />
      </div>
    </div>
  );
}

function SharedCard({ post }: { post: Row<"room_sharing_posts"> }) {
  const { user } = useAccount();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function request() {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase
      .from("roommate_requests")
      .insert({ sender_id: user.id, recipient_id: post.user_id, post_id: post.id });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success("Room request sent.");
      void qc.invalidateQueries({ queryKey: ["requests"] });
    }
  }
  async function report() {
    if (!user) return;
    const reason = window.prompt("Why are you reporting this room?");
    if (!reason?.trim()) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      post_id: post.id,
      institution_id: post.institution_id,
      reason,
    });
    if (error) toast.error(error.message);
    else toast.success("Report sent to moderators.");
  }
  return (
    <article className="property-card">
      <div className="property-photo">
        <CardPhotoCarousel
          paths={post.image_urls}
          alt={`Shared room in ${post.location}`}
          fallback={
            <div className="absolute inset-0 grid place-items-center bg-[linear-gradient(135deg,#DCEDEA_0%,#DCEDEA_50%,#C9DDDA_50%,#C9DDDA_100%)] text-[#53706F]">
              <DoorOpen size={38} strokeWidth={1.5} />
            </div>
          }
        />
        <span className="property-type">Student-shared space</span>
      </div>
      <div className="property-meta">
        <span>
          {post.capacity} {post.capacity === 1 ? "bed" : "beds"} available
        </span>
        <span>{post.available_from ? `From ${post.available_from}` : "Available now"}</span>
      </div>
      <h3>{post.location}</h3>
      <p>{post.description}</p>
      {post.facilities.length > 0 && (
        <div className="px-5 pb-1 flex gap-2 flex-wrap">
          {post.facilities.map((f) => (
            <Badge
              key={f}
              variant="secondary"
              className="normal-case tracking-normal font-semibold"
            >
              {f}
            </Badge>
          ))}
        </div>
      )}
      {post.preferences && (
        <p className="text-sm text-muted-foreground mt-2">
          <span className="font-semibold text-foreground">Looking for:</span> {post.preferences}
        </p>
      )}
      <div className="property-price">
        ₹{post.rent.toLocaleString("en-IN")}
        <span>/ person / month</span>
      </div>
      <p className="px-5 pb-1 text-sm text-muted-foreground mt-0">
        Deposit ₹{post.deposit.toLocaleString("en-IN")}
      </p>
      <div className="px-5 pb-5 pt-3 flex gap-2 flex-wrap items-center">
        {user && post.user_id !== user.id ? (
          <>
            <Button disabled={busy} onClick={request}>
              {busy ? "Sending..." : "Request this room"}
            </Button>
            <Button variant="ghost" size="icon" aria-label="Report room" onClick={report}>
              <Flag />
            </Button>
          </>
        ) : !user ? (
          <Button asChild>
            <Link to="/auth">Sign in to request</Link>
          </Button>
        ) : (
          <span className="status-badge">Your shared room</span>
        )}
      </div>
    </article>
  );
}

export function SharedStays({
  location = "",
  budget = "",
  onCount,
}: {
  location?: string;
  budget?: string;
  onCount?: (count: number) => void;
}) {
  const query = useQuery({
    queryKey: ["shared-stays", location, budget],
    queryFn: async () => {
      let q = supabase
        .from("room_sharing_posts")
        .select("*")
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(100);
      if (location.trim()) q = q.ilike("location", `%${location.trim().replace(/[%_]/g, "")}%`);
      if (budget) q = q.lte("rent", Number(budget));
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  useEffect(() => {
    onCount?.(query.data?.length ?? 0);
  }, [query.data, onCount]);
  return query.isPending ? (
    <div className="property-grid" aria-label="Loading shared rooms">
      {[0, 1, 2].map((i) => (
        <SharedCardSkeleton key={i} />
      ))}
    </div>
  ) : query.isError ? (
    <div className="error-state flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <span>Couldn't load shared rooms right now.</span>
      <Button variant="outline" onClick={() => query.refetch()}>
        Try again
      </Button>
    </div>
  ) : query.data.length ? (
    <div className="property-grid">
      {query.data.map((p) => (
        <SharedCard key={p.id} post={p} />
      ))}
    </div>
  ) : (
    <Empty
      title="No shared rooms match right now"
      description="Try a different area or budget. If you already have a room near NMITD, you can list the spare bed for other students."
      action="Share a room"
      to="/dashboard"
    />
  );
}
