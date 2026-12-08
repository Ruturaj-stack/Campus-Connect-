import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageDropzone } from "@/components/campus/image-dropzone";
import { Empty } from "@/components/campus/empty";
import { useAccount } from "@/features/account";
import { supabase } from "@/integrations/supabase/client";
import { compressPropertyImage } from "@/lib/image-compression";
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
        const { full, thumbnail } = await compressPropertyImage(file);
        const path = `${user.id}/sharing/${crypto.randomUUID()}.webp`;
        const result = await supabase.storage
          .from("property-photos")
          .upload(path, full, { contentType: "image/webp", cacheControl: "31536000" });
        if (result.error) throw result.error;
        uploaded.push(path);
        const thumbnailPath = `${path}.thumb.webp`;
        const thumbnailResult = await supabase.storage
          .from("property-photos")
          .upload(thumbnailPath, thumbnail, {
            contentType: "image/webp",
            cacheControl: "31536000",
          });
        if (thumbnailResult.error) throw thumbnailResult.error;
        uploaded.push(thumbnailPath);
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
        <span className="eyebrow">A spare bed, a new connection</span>
        <h2>{edit ? "Edit your room" : "Share a room."}</h2>
        <p className="mb-2 text-sm text-muted-foreground">
          Tell students what the space and the people in it are really like. Your exact address
          stays private until you choose to share it.
        </p>
        <label className="field-label" htmlFor="share-location">
          Neighborhood (not your precise home address)
        </label>
        <input
          className="field"
          id="share-location"
          name="location"
          required
          defaultValue={edit?.location ?? ""}
        />
        <div className="form-row">
          {[
            { key: "rent", label: "Per-person monthly rent (₹)", value: edit?.rent ?? "" },
            { key: "total", label: "Total monthly rent (₹)", value: edit?.total_rent ?? "" },
            { key: "deposit", label: "Deposit (₹)", value: edit?.deposit ?? 0 },
            { key: "capacity", label: "Available beds", value: edit?.capacity ?? 1 },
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
                min={field.key === "capacity" ? 1 : 0}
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
          About your space
        </label>
        <textarea
          className="field"
          id="share-description"
          name="description"
          rows={4}
          required
          defaultValue={edit?.description ?? ""}
        />
        <label className="field-label" htmlFor="share-preferences">
          Roommate preferences
        </label>
        <textarea
          className="field"
          id="share-preferences"
          name="preferences"
          defaultValue={edit?.preferences ?? ""}
        />
        <label className="field-label" htmlFor="share-facilities">
          Facilities (comma-separated)
        </label>
        <input
          className="field"
          id="share-facilities"
          name="facilities"
          defaultValue={edit?.facilities.join(", ") ?? ""}
        />
        <div className="mt-5">
          <ImageDropzone
            files={files}
            onChange={setFiles}
            max={Math.max(0, 8 - (edit?.image_urls.length ?? 0))}
            label="Room photos"
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Your room appears publicly only after a moderator reviews it.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button disabled={busy}>{busy ? "Saving…" : "Submit for review"}</Button>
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
          <span className="eyebrow">Your space</span>
          <h2>Share a room.</h2>
          <p>A good space is even better with the right person.</p>
        </div>
        <Button onClick={() => setOpen(true)}>
          <Plus />
          Post a room
        </Button>
      </div>
      <div className="mb-5 flex items-start gap-3 rounded-[16px] border border-border bg-surface p-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary-strong)]">
          <Sparkles className="h-4 w-4" />
        </span>
        <p className="text-sm text-muted-foreground">
          Listings are reviewed before they go live. Mention the walk to campus, the light, the
          people you already live with — the details students actually care about.
        </p>
      </div>
      {posts.isPending ? (
        <div className="loading">Loading your rooms…</div>
      ) : posts.isError ? (
        <div className="error-state">Unable to load your rooms.</div>
      ) : posts.data?.length ? (
        <div className="record-list">
          {posts.data.map((p) => (
            <div className="record" key={p.id}>
              <div>
                <h3>{p.location}</h3>
                <p>
                  ₹{p.rent.toLocaleString("en-IN")} per person · {p.capacity} beds · {p.status}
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
                        toast.success("Room closed");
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
          description="Share your spare bed or room with your student community. Your first post starts here."
          action="Explore the community"
          to="/roommates"
        />
      )}
    </>
  );
}
