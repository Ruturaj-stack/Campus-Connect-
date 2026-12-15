import { useId, useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  Sparkles,
  Utensils,
  Wallet,
  Wand2,
} from "lucide-react";
import { Tag } from "@/components/campus/tag";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/costConfig";
import {
  conciergeProfileSchema,
  type ConciergeProfile,
} from "@/lib/concierge-schema";

const BUDGET_MIN = 1000;
const BUDGET_MAX = 50_000;
const BUDGET_STEP = 500;

type FormState = {
  area_or_landmark: string;
  budget_max: number;
  room_type: string;
  food: string;
  gender_preference: string;
  curfew_time: string;
  move_in_date: string;
  notes: string;
};

const NOTES_LIMIT = 300;

const ROOM_TYPE_LABELS: Record<string, string> = {
  PG: "PG",
  flat: "Flat",
  room: "Room",
};

const FOOD_LABELS: Record<string, string> = {
  any: "Any food",
  veg: "Vegetarian",
  "non-veg": "Non-vegetarian",
};

function emptyState(initial?: ConciergeProfile | null): FormState {
  return {
    area_or_landmark: initial?.area_or_landmark ?? "",
    budget_max: initial?.budget_max ?? 12_000,
    room_type: initial?.room_type ?? "",
    food: initial?.food ?? "any",
    gender_preference: initial?.gender_preference ?? "any",
    curfew_time: initial?.curfew_time ?? "",
    move_in_date: initial?.move_in_date ?? "",
    notes: initial?.notes ?? "",
  };
}

function toPayload(state: FormState): ConciergeProfile {
  return {
    budget_max: state.budget_max,
    food: state.food as ConciergeProfile["food"],
    ...(state.area_or_landmark.trim()
      ? { area_or_landmark: state.area_or_landmark.trim() }
      : {}),
    ...(state.room_type ? { room_type: state.room_type as ConciergeProfile["room_type"] } : {}),
    ...(state.gender_preference
      ? { gender_preference: state.gender_preference as ConciergeProfile["gender_preference"] }
      : {}),
    ...(state.curfew_time ? { curfew_time: state.curfew_time } : {}),
    ...(state.move_in_date ? { move_in_date: state.move_in_date } : {}),
    ...(state.notes.trim() ? { notes: state.notes.trim() } : {}),
  };
}

type Errors = Record<string, string>;

function issuesToErrors(input: unknown): Errors {
  const result = conciergeProfileSchema.safeParse(input);
  if (result.success) return {};
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export function ConciergePlanForm({
  initial,
  running,
  onSubmit,
}: {
  initial?: ConciergeProfile | null;
  running: boolean;
  onSubmit: (profile: ConciergeProfile) => void;
}) {
  const [state, setState] = useState<FormState>(() => emptyState(initial));
  const [errors, setErrors] = useState<Errors>({});
  const baseId = useId();

  const isRefine = Boolean(initial);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setState((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const notesLeft = NOTES_LIMIT - state.notes.length;

  const field = (name: string) => `${baseId}-${name}`;
  const errorId = (name: string) => `${baseId}-${name}-error`;

  const errorList = useMemo(
    () => Object.entries(errors).filter(([, message]) => Boolean(message)),
    [errors],
  );

  const summaryPills = [
    `Up to ${formatINR(state.budget_max)}`,
    state.area_or_landmark.trim() || "Any area near NMITD",
    state.room_type ? ROOM_TYPE_LABELS[state.room_type] ?? state.room_type : "Any room type",
    FOOD_LABELS[state.food] ?? state.food,
    ...(state.curfew_time ? [`Curfew ${state.curfew_time}`] : []),
    ...(state.move_in_date ? [`Move-in ${state.move_in_date}`] : []),
  ];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running) return;
    const payload = toPayload(state);
    const found = issuesToErrors(payload);
    if (Object.keys(found).length) {
      setErrors(found);
      const first = Object.keys(found)[0];
      if (first) document.getElementById(field(first))?.focus();
      return;
    }
    const parsed = conciergeProfileSchema.safeParse(payload);
    if (!parsed.success) return;
    setErrors({});
    onSubmit(parsed.data);
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <form
        className="min-w-0 max-w-2xl rounded-[16px] border border-border bg-[var(--surface)] p-5 md:p-7"
        onSubmit={submit}
        noValidate
        aria-busy={running}
      >
        <div>
          <span className="eyebrow">{isRefine ? "Update your plan" : "Tell us the basics"}</span>
          <h2 className="mb-0 mt-2 text-[22px] font-bold tracking-tight text-foreground">
            {isRefine ? "Change budget or area" : "What does your move look like?"}
          </h2>
          <p className="mb-0 mt-2 text-sm leading-[1.55] text-muted-foreground">
            We use this to search approved NMITD-area listings, calculate the real monthly cost and
            draft enquiries. Nothing is sent without you.
          </p>
        </div>

        {errorList.length > 0 && (
          <div className="error-state mt-5" role="alert">
            Please fix {errorList.length === 1 ? "one field" : `${errorList.length} fields`} below.
          </div>
        )}

        <div className="mt-6 space-y-6">
          <fieldset className="min-w-0">
            <legend className="mb-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Where you want to stay
            </legend>
            <div className="space-y-4">
              <div className="min-w-0">
                <label className="field-label mt-0" htmlFor={field("area_or_landmark")}>
                  Area or landmark <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <input
                  className="field"
                  id={field("area_or_landmark")}
                  value={state.area_or_landmark}
                  onChange={(event) => set("area_or_landmark", event.target.value)}
                  placeholder="e.g. Shelar Nagar, Dombivli East"
                  autoComplete="off"
                  maxLength={80}
                  aria-invalid={Boolean(errors["area_or_landmark"])}
                  aria-describedby={
                    errors["area_or_landmark"] ? errorId("area_or_landmark") : `${baseId}-area-help`
                  }
                />
                <p id={`${baseId}-area-help`} className="mb-0 mt-1.5 text-xs text-muted-foreground">
                  Leave blank to search every approved stay near NMITD.
                </p>
                {errors["area_or_landmark"] && (
                  <p id={errorId("area_or_landmark")} className="mb-0 mt-1.5 text-xs font-semibold text-[var(--destructive)]">
                    {errors["area_or_landmark"]}
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <label className="field-label mt-0" htmlFor={field("room_type")}>
                  Room type <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <select
                  className="field"
                  id={field("room_type")}
                  value={state.room_type}
                  onChange={(event) => set("room_type", event.target.value)}
                >
                  <option value="">Any type</option>
                  <option value="PG">PG</option>
                  <option value="room">Private or shared room</option>
                  <option value="flat">Flat</option>
                </select>
              </div>
            </div>
          </fieldset>

          <fieldset className="min-w-0 border-t border-border pt-6">
            <legend className="mb-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Budget and basics
            </legend>
            <div className="space-y-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="field-label mt-0" htmlFor={field("budget_max")}>
                    Maximum monthly budget
                  </label>
                  <output
                    htmlFor={field("budget_max")}
                    className="rounded-full border border-border bg-[var(--surface-2)] px-3 py-1 text-sm font-bold text-foreground"
                  >
                    {formatINR(state.budget_max)} <span className="font-medium text-muted-foreground">/ month</span>
                  </output>
                </div>
                <Slider
                  id={field("budget_max")}
                  className="mt-3"
                  min={BUDGET_MIN}
                  max={BUDGET_MAX}
                  step={BUDGET_STEP}
                  value={[state.budget_max]}
                  onValueChange={([value]) => set("budget_max", value ?? BUDGET_MIN)}
                  aria-label="Maximum monthly budget"
                  aria-valuetext={`${formatINR(state.budget_max)} per month`}
                />
                <div className="mt-1 flex justify-between text-[11px] font-semibold text-muted-foreground">
                  <span>{formatINR(BUDGET_MIN)}</span>
                  <span>{formatINR(BUDGET_MAX)}</span>
                </div>
                <p className="mb-0 mt-1.5 text-xs leading-snug text-muted-foreground">
                  We count rent, utilities, food when offered and commute in the monthly estimate.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label className="field-label mt-0" htmlFor={field("food")}>
                    Food preference
                  </label>
                  <select
                    className="field"
                    id={field("food")}
                    value={state.food}
                    onChange={(event) => set("food", event.target.value)}
                    aria-invalid={Boolean(errors["food"])}
                    aria-describedby={errors["food"] ? errorId("food") : undefined}
                  >
                    <option value="any">Any / no preference</option>
                    <option value="veg">Vegetarian</option>
                    <option value="non-veg">Non-vegetarian</option>
                  </select>
                  {errors["food"] && (
                    <p id={errorId("food")} className="mb-0 mt-1.5 text-xs font-semibold text-[var(--destructive)]">
                      {errors["food"]}
                    </p>
                  )}
                </div>

                <div className="min-w-0">
                  <label className="field-label mt-0" htmlFor={field("gender_preference")}>
                    Gender preference <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <select
                    className="field"
                    id={field("gender_preference")}
                    value={state.gender_preference}
                    onChange={(event) => set("gender_preference", event.target.value)}
                  >
                    <option value="any">No preference</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                  <p className="mb-0 mt-1.5 text-xs leading-snug text-muted-foreground">
                    Listings don&apos;t record gender; you&apos;ll be reminded to confirm.
                  </p>
                </div>
              </div>
            </div>
          </fieldset>

          <fieldset className="min-w-0 border-t border-border pt-6">
            <legend className="mb-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              Timing and notes
            </legend>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label className="field-label mt-0" htmlFor={field("curfew_time")}>
                    Curfew time <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <input
                    className="field"
                    id={field("curfew_time")}
                    type="time"
                    value={state.curfew_time}
                    onChange={(event) => set("curfew_time", event.target.value)}
                    aria-invalid={Boolean(errors["curfew_time"])}
                    aria-describedby={
                      errors["curfew_time"] ? errorId("curfew_time") : `${baseId}-curfew-help`
                    }
                  />
                  <p id={`${baseId}-curfew-help`} className="mb-0 mt-1.5 text-xs leading-snug text-muted-foreground">
                    Used to check gate and guest rules on your visit.
                  </p>
                  {errors["curfew_time"] && (
                    <p id={errorId("curfew_time")} className="mb-0 mt-1.5 text-xs font-semibold text-[var(--destructive)]">
                      {errors["curfew_time"]}
                    </p>
                  )}
                </div>

                <div className="min-w-0">
                  <label className="field-label mt-0" htmlFor={field("move_in_date")}>
                    Move-in date <span className="font-normal text-muted-foreground">(optional)</span>
                  </label>
                  <input
                    className="field"
                    id={field("move_in_date")}
                    type="date"
                    value={state.move_in_date}
                    onChange={(event) => set("move_in_date", event.target.value)}
                    aria-invalid={Boolean(errors["move_in_date"])}
                    aria-describedby={errors["move_in_date"] ? errorId("move_in_date") : undefined}
                  />
                  {errors["move_in_date"] && (
                    <p id={errorId("move_in_date")} className="mb-0 mt-1.5 text-xs font-semibold text-[var(--destructive)]">
                      {errors["move_in_date"]}
                    </p>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <label className="field-label mt-0" htmlFor={field("notes")}>
                  Anything else? <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <textarea
                  className={cn("field min-h-[92px] resize-y", errors["notes"] && "border-[var(--destructive)]")}
                  id={field("notes")}
                  value={state.notes}
                  onChange={(event) => set("notes", event.target.value.slice(0, NOTES_LIMIT))}
                  placeholder="Quiet room for early classes, need parking, writing in Hindi or Marathi…"
                  maxLength={NOTES_LIMIT}
                  aria-invalid={Boolean(errors["notes"])}
                  aria-describedby={errors["notes"] ? errorId("notes") : `${baseId}-notes-help`}
                />
                <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span id={`${baseId}-notes-help`}>English, हिंदी or मराठी are welcome.</span>
                  <span aria-hidden="true">{notesLeft} left</span>
                </div>
                {errors["notes"] && (
                  <p id={errorId("notes")} className="mb-0 mt-1.5 text-xs font-semibold text-[var(--destructive)]">
                    {errors["notes"]}
                  </p>
                )}
              </div>
            </div>
          </fieldset>
        </div>

        <div className="sticky bottom-4 z-10 mt-7 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-[var(--surface)] px-4 py-3">
          <Button type="submit" size="lg" disabled={running}>
            <Wand2 aria-hidden="true" />
            {running ? "Building your plan…" : "Build my move plan"}
          </Button>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Sparkles size={14} aria-hidden="true" />
            Takes a few seconds. Drafts only.
          </span>
        </div>
      </form>

      <aside className="hidden min-w-0 xl:block" aria-label="Plan summary">
        <div className="sticky top-24 rounded-[16px] border border-border bg-[var(--surface-2)] p-5">
          <span className="eyebrow">At a glance</span>
          <h3 className="mb-0 mt-2 text-[16px] font-bold text-foreground">Your plan preview</h3>
          <p className="mb-0 mt-1 text-xs leading-[1.55] text-muted-foreground">
            This updates as you fill the form.
          </p>
          <ul className="m-0 mt-4 list-none space-y-2 p-0">
            <li className="flex items-start gap-2 text-[13px] text-foreground">
              <Wallet size={14} className="mt-0.5 shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">Up to {formatINR(state.budget_max)} per month</span>
            </li>
            <li className="flex items-start gap-2 text-[13px] text-foreground">
              <MapPin size={14} className="mt-0.5 shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {state.area_or_landmark.trim() || "Any area near NMITD"}
              </span>
            </li>
            <li className="flex items-start gap-2 text-[13px] text-foreground">
              <Utensils size={14} className="mt-0.5 shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{FOOD_LABELS[state.food] ?? state.food}</span>
            </li>
            {state.curfew_time ? (
              <li className="flex items-start gap-2 text-[13px] text-foreground">
                <Clock3 size={14} className="mt-0.5 shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />
                <span className="min-w-0">Curfew {state.curfew_time}</span>
              </li>
            ) : null}
            {state.move_in_date ? (
              <li className="flex items-start gap-2 text-[13px] text-foreground">
                <CalendarDays size={14} className="mt-0.5 shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />
                <span className="min-w-0">Move-in {state.move_in_date}</span>
              </li>
            ) : null}
          </ul>
          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-4">
            {summaryPills.slice(0, 5).map((pill) => (
              <Tag key={pill} tone="neutral" className="max-w-full [overflow-wrap:anywhere]">
                {pill}
              </Tag>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
