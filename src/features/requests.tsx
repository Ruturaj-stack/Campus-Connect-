import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeftRight, Check, Clock, Send, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { useRecordUpdates } from "@/hooks/use-record-updates";

const statusVariant: Record<string, "success" | "warning" | "secondary" | "destructive"> = {
  accepted: "success",
  pending: "warning",
  withdrawn: "secondary",
  rejected: "destructive",
};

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
      toast.success(`Request ${decision}`);
      query.refetch();
    }
  }
  return (
    <>
      <div className="mb-5">
        <span className="eyebrow">Connections</span>
        <h2 className="section-title">Your roommate requests.</h2>
        <p className="text-sm text-muted-foreground">
          Accepted requests open a private conversation in Messages.
        </p>
      </div>
      {query.isPending ? (
        <div className="loading">Loading requests…</div>
      ) : query.isError ? (
        <div className="error-state">Unable to load requests.</div>
      ) : query.data?.length ? (
        <div className="record-list">
          {query.data.map((r) => {
            const outgoing = r.sender_id === user?.id;
            return (
              <div className="record" key={r.id}>
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-[var(--primary-strong)]">
                    {outgoing ? (
                      <Send className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <UserRound className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <h3 className="flex flex-wrap items-center gap-2">
                      {outgoing ? "You reached out" : "Someone reached out"}
                      <Badge variant={statusVariant[r.status] ?? "secondary"}>{r.status}</Badge>
                    </h3>
                    <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {new Date(r.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                        {outgoing ? "Sent by you" : "Waiting for your reply"}
                      </span>
                    </p>
                  </div>
                </div>
                {r.status === "pending" && (
                  <div className="record-actions">
                    {outgoing ? (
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
                          <Check className="h-4 w-4" />
                          Accept
                        </Button>
                        <Button
                          disabled={busy}
                          variant="outline"
                          onClick={() => respond(r.id, "rejected")}
                        >
                          <X className="h-4 w-4" />
                          Decline
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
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
