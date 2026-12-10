import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { useRecordUpdates } from "@/hooks/use-record-updates";
export function Requests() {
  const { user } = useAccount();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["requests", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("roommate_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  const [busy, setBusy] = useState(false);
  useRecordUpdates(
    "roommate_requests",
    `sender_id=eq.${user?.id ?? ""}`,
    ["requests", user?.id],
    !!user,
  );
  useRecordUpdates(
    "roommate_requests",
    `recipient_id=eq.${user?.id ?? ""}`,
    ["requests", user?.id],
    !!user,
  );
  async function respond(id: string, decision: string) {
    setBusy(true);
    const { error } = await supabase.rpc("respond_request", { request_id: id, decision });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success(`Request ${decision}.`);
      await query.refetch();
      await qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
      await qc.invalidateQueries({ queryKey: ["stats"] });
    }
  }
  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">ROOMMATE REQUESTS</span>
          <h2>Your requests</h2>
          <p>When someone accepts, you'll be able to chat privately.</p>
        </div>
      </div>
      {query.isPending ? (
        <div className="record-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="record">
              <div className="space-y-2 flex-1">
                <div className="h-5 w-36 rounded bg-muted animate-pulse" />
                <div className="h-4 w-52 rounded bg-muted animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <div className="error-state flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span>Couldn't load requests.</span>
          <Button variant="outline" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.data?.length ? (
        <div className="record-list">
          {query.data.map((r) => (
            <div className="record" key={r.id}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="m-0">
                    {r.sender_id === user?.id ? "Request sent" : "Request received"}
                  </h3>
                  <span
                    className={`status-badge ${r.status === "accepted" ? "status-available" : ""}`}
                  >
                    {r.status}
                  </span>
                </div>
                <p className="m-0">{new Date(r.created_at).toLocaleDateString()}</p>
              </div>
              {r.status === "pending" && (
                <div className="record-actions">
                  {r.sender_id === user?.id ? (
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => respond(r.id, "withdrawn")}
                    >
                      Withdraw
                    </Button>
                  ) : (
                    <>
                      <Button disabled={busy} onClick={() => respond(r.id, "accepted")}>
                        Accept
                      </Button>
                      <Button
                        disabled={busy}
                        variant="outline"
                        onClick={() => respond(r.id, "rejected")}
                      >
                        Decline
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="No requests yet"
          description="When you find someone who feels like a good fit, send a request. It’s low pressure."
          action="Find roommates"
          to="/roommates"
        />
      )}
    </>
  );
}
