import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { appendSelectedPhotos, SelectedPhotoPreviews } from "@/components/campus/photo-gallery";
import { useAccount } from "@/features/account";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage, type Row } from "@/lib/campus";
export function ShareRoom({ profile }: { profile: Row<"profiles"> }) {
  const { user } = useAccount();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Row<"room_sharing_posts"> | null>(null);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const submitting = useRef(false);
  const qc = useQueryClient();
  const posts = useQuery({
    queryKey: ["my-sharing", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("room_sharing_posts")
        .select("*")
        .eq("user_id", user?.id ?? "")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    const f = new FormData(e.currentTarget);
    const uploaded: string[] = [];
    try {
      const urls = [...(edit?.image_urls ?? [])];
      if (
        files.length + urls.length > 8 ||
        files.some(
          (file) =>
            file.size > 5 * 1024 * 1024 ||
            !["image/jpeg", "image/png", "image/webp"].includes(file.type),
        )
      )
        throw new Error("Choose up to 8 JPG, PNG or WebP photos smaller than 5 MB.");
      for (const file of files) {
        const path = `${user.id}/sharing/${crypto.randomUUID()}`;
        const result = await supabase.storage.from("property-photos").upload(path, file);
        if (result.error) throw result.error;
        uploaded.push(path);
        urls.push(path);
      }
      const values = {
        user_id: user.id,
        institution_id: profile.institution_id,
        location: String(f.get("location")),
        rent: Number(f.get("rent")),
        total_rent: Number(f.get("total")),
        deposit: Number(f.get("deposit")),
        capacity: Number(f.get("capacity")),
        description: String(f.get("description")),
        preferences: String(f.get("preferences")),
        available_from: String(f.get("date")) || null,
        facilities: String(f.get("facilities") ?? "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        image_urls: urls,
        status: "pending",
      };
      const result = edit
        ? await supabase.from("room_sharing_posts").update(values).eq("id", edit.id)
        : await supabase.from("room_sharing_posts").insert(values);
      if (result.error) throw result.error;
      await qc.invalidateQueries({ queryKey: ["my-sharing"] });
      toast.success("Your room has been submitted for review.");
      setOpen(false);
      setEdit(null);
      setFiles([]);
    } catch (e) {
      if (uploaded.length) await supabase.storage.from("property-photos").remove(uploaded);
      toast.error(errorMessage(e, "Unable to save room."));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  if (open)
    return (
      <form className="profile-form" onSubmit={save}>
        <div>
          <span className="eyebrow">SHARE A ROOM</span>
          <h2 className="mt-3">{edit ? "Edit your room listing" : "Got a spare bed?"}</h2>
          <p>Share the basics clearly. Your post will be reviewed before it goes live.</p>
        </div>
        <label className="field-label" htmlFor="share-location">
          Area or neighborhood (not your exact address)
        </label>
        <input
          className="field"
          id="share-location"
          name="location"
          required
          defaultValue={edit?.location ?? ""}
          placeholder="e.g. Near NMITD, Vile Parle West"
        />
        <div className="form-row">
          {[
            { key: "rent", label: "Rent per person (₹/month)", value: edit?.rent ?? "", min: 0 },
            { key: "total", label: "Total room rent (₹/month)", value: edit?.total_rent ?? "", min: 0 },
            { key: "deposit", label: "Deposit (₹)", value: edit?.deposit ?? 0, min: 0 },
            { key: "capacity", label: "Beds available", value: edit?.capacity ?? 1, min: 1 },
          ].map((field) => (
            <div key={field.key}>
              <label className="field-label" htmlFor={`share-${field.key}`}>
                {field.label}
              </label>
              <input
                className="field"
                id={`share-${field.key}`}
                name={field.key}
                type="number"
                min={field.min}
                defaultValue={field.value}
                required
              />
            </div>
          ))}
        </div>
        <label className="field-label" htmlFor="share-date">
          Available from
        </label>
        <input
          className="field"
          type="date"
          id="share-date"
          name="date"
          defaultValue={edit?.available_from ?? ""}
        />
        <label className="field-label" htmlFor="share-description">
          About the room
        </label>
        <textarea
          className="field"
          id="share-description"
          name="description"
          rows={4}
          required
          defaultValue={edit?.description ?? ""}
          placeholder="How many people stay here, what the room is like, and any important details."
        />
        <label className="field-label" htmlFor="share-preferences">
          Who would be a good fit? (optional)
        </label>
        <textarea
          className="field"
          id="share-preferences"
          name="preferences"
          defaultValue={edit?.preferences ?? ""}
          placeholder="e.g. Student, early classes, non-smoker, okay with simple cooking."
        />
        <label className="field-label" htmlFor="share-facilities">
          Facilities (comma-separated)
        </label>
        <input
          className="field"
          id="share-facilities"
          name="facilities"
          defaultValue={edit?.facilities.join(", ") ?? ""}
          placeholder="Wi-Fi, washing machine, attached bathroom"
        />
        <label className="field-label" htmlFor="share-photos">
          Room photos (up to 8 JPG, PNG, or WebP)
        </label>
        <input
          className="field"
          id="share-photos"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => {
            setFiles((prev) =>
              appendSelectedPhotos(prev, e.target.files, edit?.image_urls.length ?? 0),
            );
            e.target.value = "";
          }}
        />
        <p className="text-xs text-muted-foreground mt-2">Clear photos help people trust the listing. Max 5 MB each.</p>
        <SelectedPhotoPreviews
          files={files}
          onRemove={(idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))}
        />
        <div className="flex flex-wrap gap-3 mt-4">
          <Button disabled={busy}>{busy ? "Saving..." : "Submit for review"}</Button>
          <Button
            variant="ghost"
            type="button"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              setEdit(null);
              setFiles([]);
            }}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  return (
    <>
      <div className="section-header">
        <div>
          <span className="eyebrow">SHARE A ROOM</span>
          <h2>Got a spare bed?</h2>
          <p>List it for students from your college. Simple, reviewed, and free.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus />
          Post a room
        </Button>
      </div>
      {posts.isPending ? (
        <div className="record-list">
          {[0, 1].map((i) => <div key={i} className="record"><div className="space-y-2 flex-1"><div className="h-5 w-40 rounded bg-muted animate-pulse" /><div className="h-4 w-64 rounded bg-muted animate-pulse" /></div></div>)}
        </div>
      ) : posts.isError ? (
        <div className="error-state flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span>Couldn't load your room posts.</span>
          <Button variant="outline" onClick={() => posts.refetch()}>Try again</Button>
        </div>
      ) : posts.data?.length ? (
        <div className="record-list">
          {posts.data.map((p) => (
            <div className="record" key={p.id}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <h3 className="m-0">{p.location}</h3>
                  <span className={`status-badge ${p.status === "approved" ? "status-available" : ""}`}>{p.status}</span>
                </div>
                <p className="m-0">
                  ₹{p.rent.toLocaleString("en-IN")} per person / month · {p.capacity} {p.capacity === 1 ? "bed" : "beds"}
                </p>
              </div>
              <div className="record-actions">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEdit(p);
                    setOpen(true);
                  }}
                >
                  Edit
                </Button>
                {p.status !== "closed" && (
                  <Button
                    variant="ghost"
                    onClick={async () => {
                      const { error } = await supabase
                        .from("room_sharing_posts")
                        .update({ status: "closed" })
                        .eq("id", p.id);
                      if (error) toast.error(error.message);
                      else {
                        toast.success("Room listing closed.");
                        posts.refetch();
                      }
                    }}
                  >
                    Close listing
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="Room for one more?"
          description="If you already have a place, you can list the spare bed for other NMITD students."
          action="Find roommates"
          to="/roommates"
        />
      )}
    </>
  );
}
