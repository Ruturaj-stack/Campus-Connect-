import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
export function Requests() {
  const { user } = useAccount();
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
  async function respond(id: string, decision: string) {
    const { error } = await supabase.rpc("respond_request", { request_id: id, decision });
    if (error) toast.error(error.message);
    else {
      toast.success(`Request ${decision}`);
      query.refetch();
    }
  }
  return (
    <>
      <h2 className="section-title">Your roommate requests.</h2>
      {query.isPending ? (
        <div className="loading">Loading requests…</div>
      ) : query.isError ? (
        <div className="error-state">Unable to load requests.</div>
      ) : query.data?.length ? (
        <div className="record-list">
          {query.data.map((r) => (
            <div className="record" key={r.id}>
              <div>
                <h3>{r.sender_id === user?.id ? "Outgoing request" : "Incoming request"}</h3>
                <p>
                  {new Date(r.created_at).toLocaleDateString()} · {r.status}
                </p>
              </div>
              {r.status === "pending" && (
                <div className="record-actions">
                  {r.sender_id === user?.id ? (
                    <Button variant="outline" onClick={() => respond(r.id, "withdrawn")}>
                      Withdraw
                    </Button>
                  ) : (
                    <>
                      <Button onClick={() => respond(r.id, "accepted")}>Accept</Button>
                      <Button variant="outline" onClick={() => respond(r.id, "rejected")}>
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
          title="Your people are out there"
          description="Discover compatible students and send your first roommate request."
          action="Find roommates"
          to="/roommates"
        />
      )}
    </>
  );
}
