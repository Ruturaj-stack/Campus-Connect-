import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { appendSelectedPhotos, SelectedPhotoPreviews } from "@/components/campus/photo-gallery";
import { OwnerCostDetailsStep } from "@/components/campus/cost-calculator/OwnerCostDetailsStep";
import {
  toOwnerCostDefaults,
  type OwnerCostDetailsValues,
} from "@/components/campus/cost-calculator/ownerCostSchema";
import { usePropertyCosts } from "@/hooks/use-property-costs";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import type { Json } from "@/integrations/supabase/types";
import { errorMessage, propertyTypes, type Row } from "@/lib/campus";
export function PropertyForm({
  profile,
  existing,
  onDone,
}: {
  profile: Row<"profiles">;
  existing?: Row<"properties">;
  onDone: () => void;
}) {
  const { user } = useAccount();
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [baseSnapshot, setBaseSnapshot] = useState({
    rent: existing?.rent ?? 0,
    deposit: existing?.deposit ?? 0,
    food: existing?.food ?? false,
  });
  const savedId = useRef(existing?.id);
  const submitting = useRef(false);
  const qc = useQueryClient();
  const existingCosts = usePropertyCosts(savedId.current);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user || submitting.current) return;
    submitting.current = true;
    const f = new FormData(e.currentTarget);
    const get = (key: string) => String(f.get(key) ?? "");
    setBusy(true);
    const added: { id: string; path: string }[] = [];
    const uploaded: string[] = [];
    try {
      if (
        files.length > 8 ||
        files.some(
          (file) =>
            file.size > 5 * 1024 * 1024 ||
            !["image/jpeg", "image/png", "image/webp"].includes(file.type),
        )
      )
        throw new Error("Choose up to 8 JPG, PNG or WebP photos, each smaller than 5 MB.");
      const values = {
        owner_id: user.id,
        institution_id: profile.institution_id,
        name: get("name"),
        location: get("location"),
        type: get("type"),
        rent: Number(get("rent")),
        deposit: Number(get("deposit")),
        available_beds: Number(get("beds")),
        description: get("description"),
        rules: get("rules"),
        amenities: get("amenities")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean),
        food: f.get("food") === "on",
        ac: f.get("ac") === "on",
        furnished: f.get("furnished") === "on",
        available_from: get("available_from") || null,
        latitude: get("latitude") ? Number(get("latitude")) : null,
        longitude: get("longitude") ? Number(get("longitude")) : null,
        status: "pending",
      };
      if (savedId.current) {
        const current = await supabase
          .from("property_images")
          .select("id", { count: "exact", head: true })
          .eq("property_id", savedId.current);
        if (current.error) throw current.error;
        if ((current.count ?? 0) + files.length > 8)
          throw new Error("A property can have at most 8 photos in total.");
      }
      const result = savedId.current
        ? await supabase
            .from("properties")
            .update(values)
            .eq("id", savedId.current)
            .select("id")
            .single()
        : await supabase.from("properties").insert(values).select("id").single();
      if (result.error) throw result.error;
      savedId.current = result.data.id;
      const current = await supabase
        .from("property_images")
        .select("id", { count: "exact", head: true })
        .eq("property_id", result.data.id);
      if (current.error) throw current.error;
      if ((current.count ?? 0) + files.length > 8)
        throw new Error("A property can have at most 8 photos in total.");
      for (const file of files) {
        const path = `${user.id}/${result.data.id}/${crypto.randomUUID()}.${file.name.split(".").at(-1)}`;
        const upload = await supabase.storage.from("property-photos").upload(path, file);
        if (upload.error) throw upload.error;
        uploaded.push(path);
        const image = await supabase
          .from("property_images")
          .insert({
            property_id: result.data.id,
            url: path,
            position: (current.count ?? 0) + added.length,
          })
          .select("id")
          .single();
        if (image.error) {
          await supabase.storage.from("property-photos").remove([path]);
          throw image.error;
        }
        added.push({ id: image.data.id, path });
      }
      setBaseSnapshot({
        rent: values.rent,
        deposit: values.deposit,
        food: values.food,
      });
      setFiles([]);
      await qc.invalidateQueries({ queryKey: ["owner-properties"] });
      toast.success("Property details saved. Now add cost details.");
      setStep(2);
    } catch (error) {
      if (added.length)
        await supabase
          .from("property_images")
          .delete()
          .in(
            "id",
            added.map((image) => image.id),
          );
      if (uploaded.length) await supabase.storage.from("property-photos").remove(uploaded);
      await qc.invalidateQueries({ queryKey: ["owner-properties"] });
      toast.error(errorMessage(error, "Could not save property."));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function saveCosts(values: OwnerCostDetailsValues) {
    if (!savedId.current || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    try {
      const { error } = await supabase.from("property_costs").upsert(
        {
          property_id: savedId.current,
          monthly_rent: values.monthly_rent,
          security_deposit: values.security_deposit,
          deposit_refundable: values.deposit_refundable,
          brokerage_fee: values.brokerage_fee,
          maintenance_monthly: values.maintenance_monthly,
          electricity_mode: values.electricity_mode,
          electricity_fixed_monthly: values.electricity_fixed_monthly,
          electricity_rate_per_unit: values.electricity_rate_per_unit,
          ac_extra_monthly: values.ac_extra_monthly,
          water_mode: values.water_mode,
          water_monthly: values.water_monthly,
          wifi_mode: values.wifi_mode,
          wifi_monthly: values.wifi_monthly,
          food_mode: values.food_mode,
          food_plans: values.food_plans as unknown as Json,
          laundry_mode: values.laundry_mode,
          laundry_monthly: values.laundry_monthly,
          cleaning_monthly: values.cleaning_monthly,
          parking_monthly: values.parking_monthly,
          distance_to_campus_km: values.distance_to_campus_km,
          other_charges: values.other_charges as unknown as Json,
          sharing_options: values.sharing_options as unknown as Json,
        },
        { onConflict: "property_id" },
      );
      if (error) throw error;
      await qc.invalidateQueries();
      toast.success("Property & cost details submitted for review.");
      onDone();
    } catch (error) {
      toast.error(errorMessage(error, "Could not save cost details."));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (step === 2) {
    return (
      <OwnerCostDetailsStep
        key={existingCosts.data?.id ?? savedId.current ?? "new"}
        defaultValues={toOwnerCostDefaults(
          existingCosts.data,
          baseSnapshot.rent,
          baseSnapshot.deposit,
          baseSnapshot.food,
        )}
        busy={busy}
        onBack={() => setStep(1)}
        onSubmitCosts={saveCosts}
      />
    );
  }

  return (
    <form className="profile-form" onSubmit={submit}>
      <span className="eyebrow">STEP 1 OF 2 · LISTING BASICS</span>
      <h2>{existing ? "Edit your property" : "Welcome someone’s next chapter."}</h2>
      <div className="progress-track" aria-label="Step 1 of 2">
        <span className="done" />
        <span />
      </div>
      <div className="form-row">
        <div>
          <label className="field-label" htmlFor="property-name">
            Property name
          </label>
          <input
            className="field"
            id="property-name"
            name="name"
            required
            maxLength={150}
            defaultValue={existing?.name ?? ""}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="property-type">
            Accommodation type
          </label>
          <select
            className="field"
            id="property-type"
            name="type"
            defaultValue={existing?.type ?? "PG"}
          >
            {propertyTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <label className="field-label" htmlFor="property-location">
        Location / address
      </label>
      <input
        className="field"
        id="property-location"
        name="location"
        required
        defaultValue={existing?.location ?? ""}
      />
      <div className="form-row">
        {[
          { key: "rent", label: "Monthly rent (₹)", value: existing?.rent ?? "" },
          { key: "deposit", label: "Deposit (₹)", value: existing?.deposit ?? 0 },
          { key: "beds", label: "Available beds", value: existing?.available_beds ?? 1 },
        ].map((field) => (
          <div key={field.key}>
            <label className="field-label" htmlFor={field.key}>
              {field.label}
            </label>
            <input
              className="field"
              id={field.key}
              name={field.key}
              type="number"
              min={0}
              required
              defaultValue={field.value}
            />
          </div>
        ))}
        <div>
          <label className="field-label" htmlFor="available-from">
            Available from
          </label>
          <input
            className="field"
            type="date"
            id="available-from"
            name="available_from"
            defaultValue={existing?.available_from ?? ""}
          />
        </div>
      </div>
      <label className="field-label" htmlFor="property-description">
        Description
      </label>
      <textarea
        className="field"
        id="property-description"
        name="description"
        required
        rows={4}
        defaultValue={existing?.description ?? ""}
      />
      <label className="field-label" htmlFor="amenities">
        Amenities (separated by commas)
      </label>
      <input
        className="field"
        id="amenities"
        name="amenities"
        placeholder="Wi-Fi, laundry, study area"
        defaultValue={existing?.amenities.join(", ") ?? ""}
      />
      <label className="field-label" htmlFor="rules">
        House rules
      </label>
      <textarea className="field" id="rules" name="rules" defaultValue={existing?.rules ?? ""} />
      <div className="flex gap-5 flex-wrap">
        {[
          { key: "food", label: "Food included", value: existing?.food },
          { key: "ac", label: "Air conditioning", value: existing?.ac },
          { key: "furnished", label: "Furnished", value: existing?.furnished },
        ].map((c) => (
          <label className="check-row" key={c.key}>
            <input type="checkbox" name={c.key} defaultChecked={c.value ?? false} />
            {c.label}
          </label>
        ))}
      </div>
      <div className="form-row">
        <div>
          <label className="field-label" htmlFor="latitude">
            Latitude (optional)
          </label>
          <input
            className="field"
            id="latitude"
            name="latitude"
            type="number"
            step="any"
            min={-90}
            max={90}
            defaultValue={existing?.latitude ?? ""}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="longitude">
            Longitude (optional)
          </label>
          <input
            className="field"
            id="longitude"
            name="longitude"
            type="number"
            step="any"
            min={-180}
            max={180}
            defaultValue={existing?.longitude ?? ""}
          />
        </div>
      </div>
      <label className="field-label" htmlFor="property-photos">
        Property photos (up to 8 high-res JPG, PNG, or WebP)
      </label>
      <input
        className="field"
        id="property-photos"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => {
          setFiles((prev) => appendSelectedPhotos(prev, e.target.files));
          e.target.value = "";
        }}
      />
      <SelectedPhotoPreviews
        files={files}
        onRemove={(idx) => setFiles((prev) => prev.filter((_, i) => i !== idx))}
      />
      <p className="text-xs mt-3">
        New and edited listings require review before appearing publicly.
      </p>
      <Button disabled={busy}>{busy ? "Saving…" : "Save & continue to cost details"}</Button>
      {savedId.current && (
        <Button type="button" variant="outline" disabled={busy} onClick={() => setStep(2)}>
          Edit cost details
        </Button>
      )}
      <Button type="button" variant="ghost" disabled={busy} onClick={onDone}>
        Cancel
      </Button>
    </form>
  );
}
