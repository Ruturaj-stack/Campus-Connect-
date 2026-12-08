import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImageDropzone } from "@/components/campus/image-dropzone";
import { OwnerCostDetailsStep } from "@/components/campus/cost-calculator/OwnerCostDetailsStep";
import {
  toOwnerCostDefaults,
  type OwnerCostDetailsValues,
} from "@/components/campus/cost-calculator/ownerCostSchema";
import { usePropertyCosts } from "@/hooks/use-property-costs";
import { supabase } from "@/integrations/supabase/client";
import { compressPropertyImage } from "@/lib/image-compression";
import { useAccount } from "@/features/account";
import type { Json } from "@/integrations/supabase/types";
import { errorMessage, propertyTypes, type Row } from "@/lib/campus";

const stages = [
  { label: "Basics", hint: "Where and what" },
  { label: "Details", hint: "Photos and rules" },
  { label: "Costs", hint: "The full picture" },
];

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
  const [stage, setStage] = useState<1 | 2>(1);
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
  const formRef = useRef<HTMLFormElement>(null);
  const qc = useQueryClient();
  const existingCosts = usePropertyCosts(savedId.current);

  function goToDetails() {
    if (!formRef.current?.reportValidity()) return;
    setStage(2);
  }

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
          .map((value) => value.trim())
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
        const { full, thumbnail } = await compressPropertyImage(file);
        const path = `${user.id}/${result.data.id}/${crypto.randomUUID()}.webp`;
        const thumbnailPath = `${path}.thumb.webp`;
        const upload = await supabase.storage
          .from("property-photos")
          .upload(path, full, { contentType: "image/webp", cacheControl: "31536000" });
        if (upload.error) throw upload.error;
        uploaded.push(path);
        const thumbnailUpload = await supabase.storage
          .from("property-photos")
          .upload(thumbnailPath, thumbnail, {
            contentType: "image/webp",
            cacheControl: "31536000",
          });
        if (thumbnailUpload.error) throw thumbnailUpload.error;
        uploaded.push(thumbnailPath);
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
          food_plans: values.food_plans as unknown as NonNullable<Json>,
          laundry_mode: values.laundry_mode,
          laundry_monthly: values.laundry_monthly,
          cleaning_monthly: values.cleaning_monthly,
          parking_monthly: values.parking_monthly,
          distance_to_campus_km: values.distance_to_campus_km,
          other_charges: values.other_charges as unknown as NonNullable<Json>,
          sharing_options: values.sharing_options as unknown as NonNullable<Json>,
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
    <form className="profile-form" onSubmit={submit} ref={formRef}>
      <span className="eyebrow">
        Step {stage} of 3 · {stages[stage - 1]?.label}
      </span>
      <h2>{existing ? "Edit your property" : "Welcome someone's next chapter."}</h2>

      <ol className="stepper" aria-label="Listing progress">
        {stages.map((item, index) => {
          const number = index + 1;
          const active = number === stage;
          const done = number < stage;
          return (
            <li key={item.label} className={active ? "active" : done ? "done" : ""}>
              <span className="stepper-dot" aria-hidden="true">
                {done ? <Check className="h-3 w-3" /> : number}
              </span>
              <span className="stepper-text">
                <strong>{item.label}</strong>
                <small>{item.hint}</small>
              </span>
            </li>
          );
        })}
      </ol>

      <fieldset hidden={stage !== 1} className="min-w-0 border-0 p-0">
        <div className="form-row">
          <div>
            <label className="field-label" htmlFor="property-name">
              Property name
            </label>
            <input
              className="field"
              id="property-name"
              name="name"
              required={stage === 1}
              maxLength={150}
              defaultValue={existing?.name ?? ""}
              placeholder="Sunlit studio near NMIMS"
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
              {propertyTypes.map((type) => (
                <option key={type}>{type}</option>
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
          required={stage === 1}
          defaultValue={existing?.location ?? ""}
          placeholder="Bandra West, Mumbai"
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
                required={stage === 1}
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

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="button" onClick={goToDetails} disabled={busy}>
            Continue to details
            <ArrowRight className="h-4 w-4" />
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={onDone}>
            Cancel
          </Button>
        </div>
      </fieldset>

      <fieldset hidden={stage !== 2} className="min-w-0 border-0 p-0">
        <label className="field-label" htmlFor="property-description">
          Description
        </label>
        <textarea
          className="field"
          id="property-description"
          name="description"
          required={stage === 2}
          rows={4}
          defaultValue={existing?.description ?? ""}
          placeholder="What makes this place feel like home? Mention the light, the study space, the walk to campus…"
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
        <textarea
          className="field"
          id="rules"
          name="rules"
          defaultValue={existing?.rules ?? ""}
          placeholder="Quiet after 10 pm, no smoking indoors, guests welcome with a heads-up."
        />

        <div className="flex flex-wrap gap-5">
          {[
            { key: "food", label: "Food included", value: existing?.food },
            { key: "ac", label: "Air conditioning", value: existing?.ac },
            { key: "furnished", label: "Furnished", value: existing?.furnished },
          ].map((choice) => (
            <label className="check-row" key={choice.key}>
              <input type="checkbox" name={choice.key} defaultChecked={choice.value ?? false} />
              {choice.label}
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

        <div className="mt-5">
          <ImageDropzone
            files={files}
            onChange={setFiles}
            max={Math.max(0, 8 - (existing?.id === savedId.current ? 0 : 0))}
            label="Property photos"
          />
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          New and edited listings require review before appearing publicly.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" disabled={busy} onClick={() => setStage(1)}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <Button disabled={busy}>{busy ? "Saving…" : "Save & continue to cost details"}</Button>
          {savedId.current && (
            <Button type="button" variant="outline" disabled={busy} onClick={() => setStep(2)}>
              Edit cost details
            </Button>
          )}
          <Button type="button" variant="ghost" disabled={busy} onClick={onDone}>
            Cancel
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
