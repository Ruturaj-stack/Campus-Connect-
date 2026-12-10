import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Empty } from "@/components/campus/empty";
import { imageUrl, institutionsOptions } from "@/features/data";
import type { Row } from "@/lib/campus";
type AdminTable =
  | "verification_requests"
  | "properties"
  | "room_sharing_posts"
  | "reports"
  | "audit_logs"
  | "profiles";
const tabs: { key: AdminTable; name: string }[] = [
  { key: "verification_requests", name: "Verification" },
  { key: "profiles", name: "Students & owners" },
  { key: "properties", name: "Properties" },
  { key: "room_sharing_posts", name: "Shared rooms" },
  { key: "reports", name: "Reports" },
  { key: "audit_logs", name: "Audit logs" },
];
export function Admin({ profile, global = false }: { profile: Row<"profiles">; global?: boolean }) {
  const qc = useQueryClient();
  const [table, setTable] = useState<AdminTable>("verification_requests");
  const [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const counts = useQuery({
    queryKey: ["admin-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_counts");
      if (error) throw error;
      return data;
    },
  });
  const institutions = useQuery(institutionsOptions);
  const query = useQuery({
    queryKey: ["admin", table, profile.institution_id, global],
    queryFn: async () => {
      let q = supabase.from(table).select("*").order("created_at", { ascending: false }).limit(100);
      if (!global && profile.institution_id) q = q.eq("institution_id", profile.institution_id);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  async function moderate(id: string, decision: string) {
    setBusy(true);
    const { error } = await supabase.rpc("moderate", {
      target_table: table,
      target_id: id,
      decision,
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else {
      toast.success(`Submission ${decision}.`);
      await query.refetch();
      await counts.refetch();
      await qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
    }
  }
  async function review(item: Row<"properties"> | Row<"room_sharing_posts">) {
    let paths: string[] = [];
    if ("image_urls" in item) paths = item.image_urls;
    else {
      const { data } = await supabase
        .from("property_images")
        .select("url")
        .eq("property_id", item.id);
      paths = data?.map((i) => i.url) ?? [];
    }
    const urls = await Promise.all(paths.map(imageUrl));
    if (!urls.some(Boolean)) {
      toast("No photos were attached to this submission.");
      return;
    }
    const first = urls.find(Boolean);
    if (first) window.open(first, "_blank", "noopener,noreferrer");
  }
  const count = counts.data;
  const metric = (key: string) =>
    count && typeof count === "object" && !Array.isArray(count) && typeof count[key] === "number"
      ? String(count[key])
      : "-";
  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">ADMIN</span>
          <h2>Institution overview</h2>
          <p>Review submissions, handle reports, and keep the community safe.</p>
        </div>
      </div>
      {counts.isError ? (
        <p className="error-state">
          Couldn't load community counts.{" "}
          <Button variant="link" className="px-1" onClick={() => counts.refetch()}>
            Try again
          </Button>
        </p>
      ) : (
        <div className="stats-grid">
          {[
            { key: "students", name: "Registered students" },
            { key: "verified", name: "Verified students" },
            { key: "pending", name: "Pending verification" },
            { key: "listings", name: "Active listings" },
            { key: "beds", name: "Available beds" },
            { key: "reports", name: "Open reports" },
            { key: "requests", name: "Open requests" },
            { key: "enquiries", name: "Enquiries" },
          ].map((s) => (
            <div className="stat" key={s.key}>
              <span>{s.name}</span>
              <strong>{metric(s.key)}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="category-tabs">
        {tabs.map((t) => (
          <Button
            key={t.key}
            variant={!settings && table === t.key ? "default" : "outline"}
            onClick={() => {
              setTable(t.key);
              setSettings(false);
            }}
          >
            {t.name}
          </Button>
        ))}
        <Button variant={settings ? "default" : "outline"} onClick={() => setSettings(true)}>
          Institution settings
        </Button>
      </div>
      {settings ? (
        <form
          className="profile-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!profile.institution_id) return;
            const f = new FormData(e.currentTarget);
            setBusy(true);
            const { error } = await supabase.rpc("update_institution", {
              inst: profile.institution_id,
              new_name: String(f.get("name")),
            });
            setBusy(false);
            if (error) toast.error(error.message);
            else {
              toast.success("Institution updated.");
              institutions.refetch();
            }
          }}
        >
          <label className="field-label" htmlFor="institution-name">
            Institution name
          </label>
          <input
            className="field"
            id="institution-name"
            name="name"
            required
            minLength={2}
            defaultValue={
              institutions.data?.find((i) => i.id === profile.institution_id)?.name ?? ""
            }
          />
          <p className="text-xs text-muted-foreground mt-3">
            Student verification is manual. Approved email domains will be configured when confirmed
            by your institution.
          </p>
          <Button disabled={busy || !profile.institution_id} className="mt-4">
            {busy ? "Saving..." : "Save institution"}
          </Button>
        </form>
      ) : query.isPending ? (
        <div className="record-list">
          {[0, 1, 2].map((i) => (
            <div key={i} className="record">
              <div className="space-y-2 flex-1">
                <div className="h-5 w-44 rounded bg-muted animate-pulse" />
                <div className="h-4 w-64 rounded bg-muted animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : query.isError ? (
        <div className="error-state">
          Couldn't load records.
          <Button variant="link" className="px-1" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : query.data.length ? (
        <div className="record-list">
          {query.data.map((item) => {
            const status = "status" in item ? item.status : null;
            const title =
              "full_name" in item
                ? item.full_name
                : "name" in item
                  ? item.name
                  : "location" in item
                    ? item.location
                    : "action" in item
                      ? item.action
                      : "reason" in item
                        ? item.reason
                        : "Verification request";
            return (
              <div className="record" key={item.id}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <h3 className="m-0">{title || "Institution record"}</h3>
                    {status && (
                      <span
                        className={`status-badge ${status === "approved" || status === "resolved" ? "status-available" : ""}`}
                      >
                        {status}
                      </span>
                    )}
                  </div>
                  <p className="m-0 text-xs text-muted-foreground">
                    {new Date(item.created_at).toLocaleString()}
                  </p>
                  {"description" in item && item.description && (
                    <p className="mt-2 mb-0">{item.description}</p>
                  )}
                  {"enrollment_number" in item && (
                    <p className="mt-2 mb-0">
                      {"course" in item && item.course ? `${item.course} · ` : ""}Enrollment:{" "}
                      {item.enrollment_number}
                    </p>
                  )}
                  {"document_path" in item && item.document_path && (
                    <Button
                      variant="link"
                      className="px-0 text-xs"
                      onClick={async () => {
                        const { data, error } = await supabase.storage
                          .from("verification-documents")
                          .createSignedUrl(item.document_path ?? "", 300);
                        if (error) toast.error(error.message);
                        else if (data) window.open(data.signedUrl, "_blank", "noopener,noreferrer");
                      }}
                    >
                      Review private document
                    </Button>
                  )}
                  {("owner_id" in item || "image_urls" in item) && (
                    <Button variant="link" className="px-0 text-xs" onClick={() => review(item)}>
                      Review photos
                    </Button>
                  )}
                </div>
                <div className="record-actions">
                  {status === "pending" &&
                    ["properties", "room_sharing_posts", "verification_requests"].includes(
                      table,
                    ) && (
                      <>
                        <Button disabled={busy} onClick={() => moderate(item.id, "approved")}>
                          Approve
                        </Button>
                        <Button
                          disabled={busy}
                          variant="outline"
                          onClick={() => moderate(item.id, "rejected")}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                  {"owner_id" in item && status === "approved" && (
                    <Button
                      variant="outline"
                      onClick={async () => {
                        const { error } = await supabase.rpc("remove_listing", {
                          property: item.id,
                        });
                        if (error) toast.error(error.message);
                        else {
                          toast.success("Listing removed.");
                          await query.refetch();
                          await counts.refetch();
                          await qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
                        }
                      }}
                    >
                      Remove listing
                    </Button>
                  )}
                  {table === "reports" && status === "open" && (
                    <Button
                      onClick={async () => {
                        const { error } = await supabase.rpc("resolve_report", {
                          report_id: item.id,
                        });
                        if (error) toast.error(error.message);
                        else {
                          toast.success("Report resolved.");
                          await query.refetch();
                          await counts.refetch();
                          await qc.invalidateQueries({ queryKey: ["sidebar-counts"] });
                        }
                      }}
                    >
                      Resolve report
                    </Button>
                  )}
                  {table === "profiles" && "suspended" in item && (
                    <Button
                      variant="outline"
                      onClick={async () => {
                        const { error } = await supabase.rpc("suspend_user", {
                          target_user: item.id,
                          suspend: !item.suspended,
                        });
                        if (error) toast.error(error.message);
                        else {
                          toast.success(
                            item.suspended ? "Account restored." : "Account suspended.",
                          );
                          query.refetch();
                        }
                      }}
                    >
                      {item.suspended ? "Restore account" : "Suspend"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty
          title="Nothing to review right now"
          description="New submissions, reports, and activity will show up here."
        />
      )}
    </>
  );
}
