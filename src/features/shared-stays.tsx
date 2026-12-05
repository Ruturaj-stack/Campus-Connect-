import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { DoorOpen, Flag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { imageUrl } from "@/features/data";
import type { Row } from "@/lib/campus";
function SharedCard({ post }: { post: Row<"room_sharing_posts"> }) {
  const { user } = useAccount();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const p = post.image_urls[0];
    if (p) imageUrl(p).then(setUrl);
  }, [post]);
  async function request() {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase
      .from("roommate_requests")
      .insert({ sender_id: user.id, recipient_id: post.user_id, post_id: post.id });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Room request sent.");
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
        {url ? <img src={url} alt={`Shared room in ${post.location}`} /> : <DoorOpen size={38} />}
        <span className="property-type">Student-shared space</span>
      </div>
      <div className="property-meta">
        <span>{post.capacity} available beds</span>
        <span>{post.available_from ? `From ${post.available_from}` : "Available now"}</span>
      </div>
      <h3>{post.location}</h3>
      <p>{post.description}</p>
      <div className="preference-pills">
        {post.facilities.map((f) => (
          <span key={f}>{f}</span>
        ))}
      </div>
      {post.preferences && <p>{post.preferences}</p>}
      <div className="property-price">
        ₹{post.rent.toLocaleString("en-IN")}
        <span>/ person / month</span>
      </div>
      <p className="mt-3">Deposit ₹{post.deposit.toLocaleString("en-IN")}</p>
      <div className="record-actions">
        {user && post.user_id !== user.id ? (
          <>
            <Button disabled={busy} onClick={request}>
              Request this room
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
    <div className="loading">Finding shared spaces…</div>
  ) : query.isError ? (
    <div className="error-state">
      Unable to load shared rooms.
      <Button variant="link" onClick={() => query.refetch()}>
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
      title="Make room for a new connection"
      description="No approved shared rooms match your search yet. Have an available bed? Share it with your student community."
      action="Share a room"
      to="/dashboard"
    />
  );
}
