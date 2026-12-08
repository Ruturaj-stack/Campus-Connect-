import { useQuery } from "@tanstack/react-query";
import { Bell, BellRing, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { useRecordUpdates } from "@/hooks/use-record-updates";

export function Notifications() {
  const { user } = useAccount();
  const query = useQuery({
    queryKey: ["notifications", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  useRecordUpdates(
    "notifications",
    `user_id=eq.${user?.id ?? ""}`,
    ["notifications", user?.id],
    !!user,
  );
  async function read(id?: string) {
    if (!user) return;
    let q = supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id);
    if (id) q = q.eq("id", id);
    const { error } = await q;
    if (error) toast.error(error.message);
    else query.refetch();
  }
  const unread = query.data?.filter((n) => !n.read_at).length ?? 0;
  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">Stay in the loop</span>
          <h2>Notifications.</h2>
          <p>
            {unread
              ? `${unread} new ${unread === 1 ? "update" : "updates"} waiting for you.`
              : "You're all caught up."}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => read()}
          disabled={!query.data?.some((n) => !n.read_at)}
        >
          <CheckCheck />
          Mark all read
        </Button>
      </div>
      {query.isPending ? (
        <div className="loading">Loading updates…</div>
      ) : query.isError ? (
        <div className="error-state">Unable to load notifications.</div>
      ) : query.data?.length ? (
        <div className="record-list">
          {query.data.map((n) => (
            <div
              className={`record ${!n.read_at ? "border-primary/25 bg-primary/5" : ""}`}
              key={n.id}
            >
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border ${
                    !n.read_at
                      ? "border-primary/35 bg-[var(--tint)] text-[var(--primary-strong)]"
                      : "border-border bg-surface-2 text-muted-foreground"
                  }`}
                >
                  {!n.read_at ? (
                    <BellRing className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Bell className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2">
                    {n.title}
                    {!n.read_at && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--tint)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--primary-strong)]">
                        New
                      </span>
                    )}
                  </h3>
                  <p>{n.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(n.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>
              {!n.read_at && (
                <Button variant="ghost" size="sm" onClick={() => read(n.id)}>
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="All quiet for now"
          description="Requests, messages, verification updates and new enquiries will appear here."
        />
      )}
    </>
  );
}
