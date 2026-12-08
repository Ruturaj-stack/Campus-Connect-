import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, PenLine, Pause, Play, Building2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Empty } from "@/components/campus/empty";
import { PropertyForm } from "@/features/property-form";
import { supabase } from "@/integrations/supabase/client";
import type { Row } from "@/lib/campus";

const propertyStatus: Record<string, "success" | "warning" | "secondary" | "destructive"> = {
  approved: "success",
  pending: "warning",
  inactive: "secondary",
  rejected: "destructive",
};
export function OwnerProperties({ profile }: { profile: Row<"profiles"> }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Row<"properties"> | undefined>();
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["owner-properties", profile.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("properties")
        .select("*")
        .eq("owner_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  async function change(p: Row<"properties">, remove = false) {
    if (remove && !window.confirm("Delete this property and its associated enquiries?")) return;
    const result = remove
      ? await supabase.from("properties").delete().eq("id", p.id)
      : await supabase
          .from("properties")
          .update({ status: p.status === "inactive" ? "pending" : "inactive" })
          .eq("id", p.id);
    if (result.error) toast.error(result.error.message);
    else {
      toast.success(remove ? "Property deleted" : "Availability updated");
      qc.invalidateQueries();
    }
  }
  if (open)
    return (
      <PropertyForm
        profile={profile}
        {...(edit ? { existing: edit } : {})}
        onDone={() => {
          setOpen(false);
          setEdit(undefined);
        }}
      />
    );
  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">Owner hub</span>
          <h2>Your properties.</h2>
          <p>Spaces for someone’s next chapter.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus />
          Add property
        </Button>
      </div>
      {query.isPending ? (
        <div className="loading">Loading properties…</div>
      ) : query.isError ? (
        <div className="error-state">Unable to load properties.</div>
      ) : query.data?.length ? (
        <div className="record-list">
          {query.data.map((p) => (
            <div className="record" key={p.id}>
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-[var(--primary-strong)]">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2">
                    {p.name}
                    <Badge variant={propertyStatus[p.status] ?? "secondary"}>{p.status}</Badge>
                  </h3>
                  <p>
                    {p.location} · ₹{p.rent.toLocaleString("en-IN")} · {p.available_beds} beds
                  </p>
                </div>
              </div>
              <div className="record-actions">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Edit ${p.name}`}
                  onClick={() => {
                    setEdit(p);
                    setOpen(true);
                  }}
                >
                  <PenLine />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={
                    p.status === "inactive" ? "Submit property for review" : "Deactivate property"
                  }
                  onClick={() => change(p)}
                >
                  {p.status === "inactive" ? <Play /> : <Pause />}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${p.name}`}
                  onClick={() => change(p, true)}
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="Your first stay starts here"
          description="Add a property, upload real photos, and submit it for institution review."
          action="Complete your profile"
          to="/dashboard"
        />
      )}
    </>
  );
}
export function Enquiries() {
  const query = useQuery({
    queryKey: ["enquiries"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("property_enquiries")
        .select("*,properties(name)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  return (
    <>
      <div className="mb-5">
        <span className="eyebrow">Interest in your stays</span>
        <h2 className="section-title">Property enquiries.</h2>
        <p className="text-sm text-muted-foreground">
          Students who reached out about your listings. Open a conversation to answer them.
        </p>
      </div>
      {query.isPending ? (
        <div className="loading">Loading enquiries…</div>
      ) : query.isError ? (
        <div className="error-state">Unable to load enquiries.</div>
      ) : query.data?.length ? (
        <div className="record-list">
          {query.data.map((e) => (
            <div className="record" key={e.id}>
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-surface-2 text-[var(--primary-strong)]">
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="flex flex-wrap items-center gap-2">
                    {e.properties?.name ?? "Property enquiry"}
                    <Badge variant={e.status === "open" ? "warning" : "secondary"}>
                      {e.status}
                    </Badge>
                  </h3>
                  <p>{e.message}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {new Date(e.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                onClick={async () => {
                  const { error } = await supabase.rpc("start_enquiry_chat", { enquiry_id: e.id });
                  if (error) toast.error(error.message);
                  else {
                    toast.success("Conversation opened. Find it in Messages.");
                    query.refetch();
                  }
                }}
              >
                Open conversation
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="The right connection is coming"
          description="Your accommodation enquiries will appear here."
        />
      )}
    </>
  );
}
