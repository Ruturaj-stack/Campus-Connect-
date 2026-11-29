import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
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
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notifications-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => qc.invalidateQueries({ queryKey: ["notifications"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, qc]);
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
  return (
    <>
      <div className="section-header">
        <h2>Notifications.</h2>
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
            <div className="record" key={n.id}>
              <div>
                <h3>
                  {n.title}
                  {!n.read_at && " · New"}
                </h3>
                <p>
                  {n.body} {new Date(n.created_at).toLocaleDateString()}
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
          title="All quiet for now"
          description="Requests, messages, verification updates and new enquiries will appear here."
        />
      )}
    </>
  );
}
