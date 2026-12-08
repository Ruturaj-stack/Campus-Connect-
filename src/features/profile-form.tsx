import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { institutionsOptions } from "@/features/data";
import { useAccount } from "@/features/account";
import { errorMessage, profileNextStep, type Row } from "@/lib/campus";
export function ProfileForm({
  profile,
  onComplete,
  onStart,
  accountRole = "student",
}: {
  profile: Row<"profiles">;
  onComplete?: () => void;
  onStart?: () => void;
  accountRole?: string;
}) {
  const { user } = useAccount();
  const qc = useQueryClient();
  const institutions = useQuery(institutionsOptions);
  const preferences = useQuery({
    queryKey: ["preferences", profile.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_profiles")
        .select("*")
        .eq("user_id", profile.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const owner = useQuery({
    queryKey: ["owner-profile", profile.id],
    enabled: accountRole === "owner",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("owner_profiles")
        .select("business_name")
        .eq("user_id", profile.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<"student" | "owner">(
    accountRole === "owner" ? "owner" : "student",
  );
  const [busy, setBusy] = useState(false);
  const [institutionId, setInstitutionId] = useState(profile.institution_id ?? "");
  const [document, setDocument] = useState<File | null>(null);
  const selfManaged = accountRole === "student" || accountRole === "owner";
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user || busy) return;
    if (step === 1) onStart?.();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      if (step === 1) {
        const institution = selfManaged
          ? String(f.get("institution") ?? "")
          : (profile.institution_id ?? "");
        if (
          document &&
          (document.size > 5 * 1024 * 1024 ||
            !["application/pdf", "image/jpeg", "image/png"].includes(document.type))
        )
          throw new Error("Choose a PDF, JPG or PNG smaller than 5 MB.");
        const { error } = await supabase
          .from("profiles")
          .update({
            full_name: String(f.get("full_name") ?? ""),
            institution_id: institution || null,
            enrollment_number: String(f.get("enrollment") ?? ""),
            course: String(f.get("course") ?? ""),
            academic_year: String(f.get("year") ?? ""),
          })
          .eq("id", user.id);
        if (error) throw error;
        if (accountRole === "student" || accountRole === "owner") {
          const choice = await supabase.rpc("choose_account", { account: role });
          if (choice.error) throw choice.error;
        }
        if (selfManaged && role === "owner") {
          const result = await supabase
            .from("owner_profiles")
            .upsert({ user_id: user.id, business_name: String(f.get("business") ?? "") });
          if (result.error) throw result.error;
        }
        if (selfManaged && institution) {
          let path: string | null = null;
          if (document) {
            if (
              document.size > 5 * 1024 * 1024 ||
              !["application/pdf", "image/jpeg", "image/png"].includes(document.type)
            )
              throw new Error("Choose a PDF, JPG or PNG smaller than 5 MB.");
            path = `${user.id}/${crypto.randomUUID()}-${document.name.replace(/[^a-zA-Z0-9.-]/g, "")}`;
            const upload = await supabase.storage
              .from("verification-documents")
              .upload(path, document);
            if (upload.error) throw upload.error;
          }
          const request = await supabase.rpc("submit_verification", path ? { document: path } : {});
          if (request.error) {
            if (path) await supabase.storage.from("verification-documents").remove([path]);
            throw request.error;
          }
        }
        setStep(profileNextStep(accountRole, role));
      } else if (step === 2) {
        const min = Number(f.get("budget_min"));
        const max = Number(f.get("budget_max"));
        if (max < min) throw new Error("Your maximum budget must be at least your minimum.");
        const { error } = await supabase.from("student_profiles").upsert({
          user_id: user.id,
          budget_min: min,
          budget_max: max,
          preferred_location: String(f.get("location")),
          food: String(f.get("food")),
          lifestyle: String(f.get("lifestyle")),
          cleanliness: String(f.get("cleanliness")),
          sleep_schedule: String(f.get("sleep")),
          sharing: String(f.get("sharing")),
          smoking: String(f.get("smoking")),
          accommodation_type: String(f.get("type")),
          bio: String(f.get("bio") ?? ""),
          move_in: String(f.get("move_in") ?? "") || null,
          discoverable: f.get("discoverable") === "on",
        });
        if (error) throw error;
        setStep(3);
      } else {
        await qc.invalidateQueries();
        onComplete?.();
        toast.success("Your profile is saved.");
      }
      await qc.invalidateQueries({ queryKey: ["account-details"] });
    } catch (error) {
      toast.error(errorMessage(error, "Could not save your profile."));
    } finally {
      setBusy(false);
    }
  }
  const prefs = preferences.data;
  return (
    <form className="profile-form" onSubmit={save}>
      <span className="eyebrow">YOUR SPACE, YOUR WAY</span>
      <h2>
        {step === 1
          ? "First, a little about you."
          : step === 2
            ? "What feels like home?"
            : "You’re on your way."}
      </h2>
      <ol className="stepper" aria-label={`Step ${step} of 3`}>
        {[
          { n: 1, label: "About you", hint: "Name and institution" },
          { n: 2, label: "Preferences", hint: "How you like to live" },
          { n: 3, label: "Done", hint: "Start connecting" },
        ].map((item) => (
          <li key={item.n} className={item.n === step ? "active" : item.n < step ? "done" : ""}>
            <span className="stepper-dot" aria-hidden="true">
              {item.n < step ? <Check className="h-3 w-3" /> : item.n}
            </span>
            <span className="stepper-text">
              <strong>{item.label}</strong>
              <small>{item.hint}</small>
            </span>
          </li>
        ))}
      </ol>
      {step === 1 ? (
        <>
          {(accountRole === "student" || accountRole === "owner") && (
            <div className="category-tabs">
              <Button
                type="button"
                variant={role === "student" ? "default" : "outline"}
                onClick={() => setRole("student")}
              >
                I’m a student
              </Button>
              <Button
                type="button"
                variant={role === "owner" ? "default" : "outline"}
                onClick={() => setRole("owner")}
              >
                I’m a property owner
              </Button>
            </div>
          )}
          <label className="field-label" htmlFor="profile-name">
            Full name
          </label>
          <input
            className="field"
            id="profile-name"
            name="full_name"
            required
            defaultValue={profile.full_name}
          />
          <div className="form-row">
            <div>
              <label className="field-label" htmlFor="institution">
                Institution
              </label>
              <select
                className="field"
                id="institution"
                name="institution"
                required={selfManaged}
                disabled={!selfManaged}
                value={institutionId}
                onChange={(e) => setInstitutionId(e.target.value)}
              >
                <option value="">Choose your institution</option>
                {institutions.data?.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="enrollment">
                {role === "student" ? "Enrollment number" : "Business name"}
              </label>
              <input
                className="field"
                id="enrollment"
                name={role === "student" ? "enrollment" : "business"}
                required
                key={`${role}-${owner.data?.business_name ?? ""}`}
                defaultValue={
                  role === "student"
                    ? (profile.enrollment_number ?? "")
                    : (owner.data?.business_name ?? "")
                }
              />
            </div>
          </div>
          {role === "student" && (
            <div className="form-row">
              <div>
                <label className="field-label" htmlFor="course">
                  Course
                </label>
                <input
                  className="field"
                  id="course"
                  name="course"
                  defaultValue={profile.course ?? ""}
                  required
                />
              </div>
              <div>
                <label className="field-label" htmlFor="year">
                  Academic year
                </label>
                <select
                  className="field"
                  id="year"
                  name="year"
                  defaultValue={profile.academic_year ?? "First year"}
                >
                  <option>First year</option>
                  <option>Second year</option>
                  <option>Third year</option>
                  <option>Fourth year</option>
                  <option>Postgraduate</option>
                </select>
              </div>
            </div>
          )}
          {selfManaged && (
            <div className="mt-5 rounded-[16px] border border-dashed border-border bg-surface p-4">
              <label className="field-label mt-0" htmlFor="verification-file">
                Verification document (optional, private)
              </label>
              <input
                className="field"
                id="verification-file"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(e) => setDocument(e.target.files?.[0] ?? null)}
              />
              <p className="mt-2 text-xs text-muted-foreground">
                Verification is reviewed by your institution. Your email and enrolment information
                stay private. PDF, JPG or PNG up to 5 MB.
              </p>
            </div>
          )}
        </>
      ) : step === 2 ? (
        <>
          <div className="form-row">
            <div>
              <label className="field-label" htmlFor="budget-min">
                Minimum monthly budget (₹)
              </label>
              <input
                className="field"
                id="budget-min"
                name="budget_min"
                type="number"
                min={0}
                defaultValue={prefs?.budget_min ?? 0}
                required
              />
            </div>
            <div>
              <label className="field-label" htmlFor="budget-max">
                Maximum monthly budget (₹)
              </label>
              <input
                className="field"
                id="budget-max"
                name="budget_max"
                type="number"
                min={0}
                defaultValue={prefs?.budget_max ?? 10000}
                required
              />
            </div>
          </div>
          <label className="field-label" htmlFor="preferred-location">
            Preferred area
          </label>
          <input
            className="field"
            id="preferred-location"
            name="location"
            defaultValue={prefs?.preferred_location ?? ""}
            placeholder="Your preferred neighborhood"
            required
          />
          <div className="form-row">
            {[
              {
                name: "food",
                label: "Food preference",
                values: ["Vegetarian", "Non-vegetarian", "Vegan", "No preference"],
                value: prefs?.food,
              },
              {
                name: "lifestyle",
                label: "Lifestyle",
                values: ["Quiet", "Social", "Balanced"],
                value: prefs?.lifestyle,
              },
              {
                name: "cleanliness",
                label: "Cleanliness",
                values: ["Very tidy", "Tidy", "Relaxed"],
                value: prefs?.cleanliness,
              },
              {
                name: "sleep",
                label: "Sleep routine",
                values: ["Early bird", "Night owl", "Flexible"],
                value: prefs?.sleep_schedule,
              },
              {
                name: "sharing",
                label: "Room sharing",
                values: ["Private room", "Two sharing", "Three sharing", "Flexible"],
                value: prefs?.sharing,
              },
              {
                name: "smoking",
                label: "Smoking preference",
                values: ["Non-smoking", "Smoking", "No preference"],
                value: prefs?.smoking,
              },
              {
                name: "type",
                label: "Accommodation type",
                values: ["PG", "Private room", "Shared room", "Flat", "Hostel", "Studio apartment"],
                value: prefs?.accommodation_type,
              },
            ].map((field) => (
              <div key={field.name}>
                <label className="field-label" htmlFor={field.name}>
                  {field.label}
                </label>
                <select
                  className="field"
                  id={field.name}
                  name={field.name}
                  defaultValue={field.value ?? ""}
                >
                  <option value="">Not specified</option>
                  {field.values.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
            ))}
            <div>
              <label className="field-label" htmlFor="move-in">
                Move-in date
              </label>
              <input
                className="field"
                type="date"
                id="move-in"
                name="move_in"
                defaultValue={prefs?.move_in ?? ""}
              />
            </div>
          </div>
          <label className="field-label" htmlFor="bio">
            A little about you (shared with matches)
          </label>
          <textarea
            className="field"
            id="bio"
            name="bio"
            maxLength={500}
            defaultValue={prefs?.bio ?? ""}
          />
          <label className="check-row">
            <input
              type="checkbox"
              name="discoverable"
              defaultChecked={prefs?.discoverable ?? false}
            />
            Make my verified profile discoverable to students at my institution
          </label>
        </>
      ) : (
        <div className="empty-state">
          <Check className="mx-auto mb-4" />
          <h3>Your next chapter starts here.</h3>
          <p>
            {selfManaged
              ? "Your details are saved. Institution verification remains pending until an authorized administrator reviews your submission."
              : "Your profile details are saved."}
          </p>
        </div>
      )}
      <Button disabled={busy}>
        {busy ? "Saving…" : step === 3 ? "Go to my overview" : "Save & continue"}
        <ArrowRight />
      </Button>
      {step === 2 && (
        <Button variant="ghost" type="button" onClick={() => setStep(1)}>
          Back
        </Button>
      )}
    </form>
  );
}
