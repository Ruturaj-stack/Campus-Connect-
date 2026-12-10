import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { useRecordUpdates } from "@/hooks/use-record-updates";
export function Notifications() {
  const { user } = useAccount();
  const qc = useQueryClient();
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
    else {
      await query.refetch();
      await qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
      await qc.invalidateQueries({ queryKey: ["stats"] });
    }
  }
  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">NOTIFICATIONS</span>
          <h2>Updates</h2>
          <p>Requests, messages, and account updates show up here.</p>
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
        <div className="record-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="record">
              <div className="space-y-2 flex-1">
                <div className="h-5 w-40 rounded bg-muted animate-pulse" />
                <div className="h-4 w-64 rounded bg-muted animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <div className="error-state flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span>Couldn't load notifications.</span>
          <Button variant="outline" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.data?.length ? (
        <div className="record-list">
          {query.data.map((n) => (
            <div className="record" key={n.id}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="m-0">{n.title}</h3>
                  {!n.read_at && <span className="status-badge status-available">New</span>}
                </div>
                <p className="m-0">{n.body}</p>
                <p className="mt-2 mb-0 text-xs text-muted-foreground">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
              {!n.read_at && (
                <Button variant="ghost" onClick={() => read(n.id)}>
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="All caught up"
          description="New requests, messages, and verification updates will appear here."
        />
      )}
    </>
  );
}
