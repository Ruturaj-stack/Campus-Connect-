import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  Info,
  KeyRound,
  ListChecks,
  Lock,
  MinusCircle,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { NoResultsIllustration } from "@/components/campus/illustrations";
import { SectionHeader } from "@/components/campus/section-header";
import { Tag } from "@/components/campus/tag";
import { ConciergePickCard } from "@/components/concierge/pick-card";
import { ConciergePlanForm } from "@/components/concierge/plan-form";
import { ConciergeTrace } from "@/components/concierge/plan-trace";
import { useAccount } from "@/features/account";
import { supabase } from "@/integrations/supabase/client";
import { formatINR } from "@/lib/costConfig";
import {
  CONCIERGE_FOOTER_LINE,
  CONCIERGE_MISSING_KEY_MESSAGE,
  type ConciergePlan,
  type ConciergeProfile,
  type PlanStep,
} from "@/lib/concierge-schema";
import { friendlyDate, friendlyTime } from "@/lib/concierge-utils";
import { runConcierge } from "@/lib/concierge.functions";
import { cn } from "@/lib/utils";

const ROOM_TYPE_LABELS: Record<string, string> = {
  PG: "PG",
  flat: "Flat",
  room: "Private or shared room",
};

const FOOD_LABELS: Record<string, string> = {
  veg: "Vegetarian",
  "non-veg": "Non-vegetarian",
  any: "Any food",
};

function friendlyConciergeError(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/not configured|LLM_API_KEY/i.test(message)) return CONCIERGE_MISSING_KEY_MESSAGE;
  if (/unauthorized|not authenticated|sign in/i.test(message)) {
    return "Please sign in again to run your move plan.";
  }
  if (/3 plans|wait a few minutes/i.test(message)) return message;
  if (/already being built/i.test(message)) return message;
  if (/can't reach the AI|taking a break|busy right now|very busy right now|wait a bit|can't help with that request/i.test(message)) {
    return message;
  }
  return "Move Concierge couldn't finish your plan. Please try again in a moment.";
}

function firstSentence(text: string): string {
  const match = text.trim().match(/^[^.!?]+[.!?]?/);
  return (match?.[0] ?? text).trim();
}

function profilePills(profile: ConciergeProfile): string[] {
  return [
    `Up to ${formatINR(profile.budget_max)}/month`,
    profile.area_or_landmark || "Any area near NMITD",
    profile.room_type ? ROOM_TYPE_LABELS[profile.room_type] ?? profile.room_type : "Any room type",
    FOOD_LABELS[profile.food] ?? profile.food,
    ...(profile.curfew_time ? [`Curfew ${friendlyTime(profile.curfew_time)}`] : []),
  ];
}

function relaxProfile(profile: ConciergeProfile, suggestion: string): ConciergeProfile {
  const next: ConciergeProfile = { ...profile };
  const lower = suggestion.toLowerCase();
  const amount = suggestion.replace(/,/g, "").match(/\b(\d{4,6})\b/);

  if (/budget|₹|cost|rent/.test(lower) && amount) {
    next.budget_max = Math.min(200_000, Math.max(1000, Number(amount[1])));
  } else if (/budget|cost|rent/.test(lower)) {
    next.budget_max = Math.min(200_000, next.budget_max + 2000);
  }
  if (/area|landmark|near/.test(lower)) delete next.area_or_landmark;
  if (/food|meal|veg/.test(lower)) next.food = "any";
  if (/curfew|gate|guest/.test(lower)) delete next.curfew_time;
  if (/room type|\bpg\b|flat|private|shared/.test(lower)) delete next.room_type;
  if (/gender/.test(lower)) next.gender_preference = "any";
  if (/move-in|move in|date/.test(lower)) delete next.move_in_date;
  return next;
}

function StatusIcon({ status }: { status: PlanStep["status"] }) {
  if (status === "done") {
    return <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />;
  }
  if (status === "skipped") {
    return <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />;
  }
  return <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--destructive)]" aria-hidden="true" />;
}

function StateCard({
  tone,
  title,
  message,
  detail,
  onRetry,
  onEdit,
}: {
  tone: "config" | "error";
  title: string;
  message: string;
  detail?: string;
  onRetry: () => void;
  onEdit: () => void;
}) {
  const Icon = tone === "config" ? KeyRound : AlertTriangle;
  return (
    <section
      role={tone === "config" ? "status" : "alert"}
      className="mx-auto w-full max-w-xl rounded-[16px] border border-border bg-[var(--surface)] p-6 text-center md:p-8"
    >
      <span
        className={cn(
          "mx-auto grid h-11 w-11 place-items-center rounded-full border border-border bg-[var(--surface-2)]",
          tone === "config" ? "text-[var(--primary-strong)]" : "text-[var(--destructive)]",
        )}
      >
        <Icon size={18} aria-hidden="true" />
      </span>
      <h2 className="mb-0 mt-4 text-lg font-bold text-foreground">{title}</h2>
      <p className="mb-0 mt-2 text-sm leading-[1.55] text-muted-foreground [overflow-wrap:anywhere]">
        {message}
      </p>
      {detail && <p className="mb-0 mt-2 text-[11px] text-muted-foreground">{detail}</p>}
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Button size="sm" onClick={onRetry} aria-label="Retry">
          <RotateCcw aria-hidden="true" />
          Try again
        </Button>
        <Button size="sm" variant="ghost" onClick={onEdit}>
          Edit my details
        </Button>
      </div>
    </section>
  );
}

function Panel({
  title,
  description,
  count,
  icon: Icon,
  open,
  children,
}: {
  title: string;
  description: string;
  count?: number;
  icon: typeof ListChecks;
  open?: boolean | undefined;
  children: React.ReactNode;
}) {
  return (
    <details open={open} className="concierge-panel group min-w-0 rounded-[14px] border border-border bg-[var(--surface)]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3">
        <span className="flex min-w-0 items-center gap-2">
          <Icon size={15} className="shrink-0 text-[var(--primary-strong)]" aria-hidden="true" />
          <span className="truncate text-[13px] font-bold text-foreground">{title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
          {count !== undefined && <span>{count}</span>}
          <ChevronDown size={14} className="transition-transform group-open:rotate-180" aria-hidden="true" />
        </span>
      </summary>
      <div className="border-t border-border px-4 py-4">
        <p className="mb-0 text-[11px] leading-[1.5] text-muted-foreground">{description}</p>
        <div className="mt-3">{children}</div>
      </div>
    </details>
  );
}

function ChecklistPanel({
  title,
  description,
  items,
  open,
  icon,
}: {
  title: string;
  description: string;
  items: string[];
  open?: boolean;
  icon: typeof ListChecks;
}) {
  const baseId = useId();
  return (
    <Panel title={title} description={description} count={items.length} icon={icon} open={open}>
      <ul className="m-0 list-none space-y-2.5 p-0">
        {items.map((item, index) => {
          const id = `${baseId}-${index}`;
          return (
            <li key={id} className="flex items-start gap-2">
              <input
                type="checkbox"
                id={id}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--primary-strong)]"
              />
              <label
                htmlFor={id}
                className="min-w-0 cursor-pointer text-[12px] leading-[1.5] text-foreground [overflow-wrap:anywhere]"
              >
                {item}
              </label>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function RoommatePanel({ roommates }: { roommates: NonNullable<ConciergePlan["roommates"]> }) {
  return (
    <Panel
      title="Roommate matches"
      description="Public profiles that overlap your budget or area."
      count={roommates.length}
      icon={Users}
      open
    >
      <ul className="m-0 list-none space-y-3 p-0">
        {roommates.map((person, index) => (
          <li key={`${person.first_name}-${index}`} className="min-w-0 rounded-[12px] border border-border bg-[var(--surface-2)] p-3">
            <div className="flex items-start gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-[var(--tint)] text-xs font-extrabold text-[var(--primary-strong)]">
                {person.first_name.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="m-0 text-[13px] font-bold text-foreground [overflow-wrap:anywhere]">
                  {person.first_name}
                </p>
                <p className="m-0 text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
                  {[person.course, person.year].filter(Boolean).join(" · ") || "Student"}
                </p>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <Tag tone="neutral" className="max-w-full [overflow-wrap:anywhere]">
                <Wallet size={11} aria-hidden="true" />
                {person.budget_range}
              </Tag>
              {person.habits.slice(0, 3).map((habit) => (
                <Tag key={habit} tone="neutral" className="max-w-full [overflow-wrap:anywhere]">
                  {habit}
                </Tag>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="ghost" asChild className="px-0">
          <Link to="/roommates">
            See all roommates
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
      <p className="mb-0 mt-2 text-[10px] leading-snug text-muted-foreground">
        Contact happens inside the app; no phone numbers or emails are shown.
      </p>
    </Panel>
  );
}

function HowDecidedPanel({ plan }: { plan: ConciergePlan }) {
  return (
    <Panel
      title="How I decided"
      description="The tools the agent ran, in order."
      count={plan.steps.length}
      icon={ListChecks}
    >
      <ol className="m-0 list-none space-y-2 p-0">
        {plan.steps.map((step, index) => (
          <li key={`${step.tool}-${index}`} className="flex items-start gap-2 text-[12px] leading-[1.5]">
            <StatusIcon status={step.status} />
            <span className="min-w-0">
              <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{step.label}</span>
              {step.detail && (
                <span className="text-muted-foreground [overflow-wrap:anywhere]"> — {step.detail}</span>
              )}
            </span>
          </li>
        ))}
      </ol>

      {plan.top_picks.length > 0 && (
        <details className="concierge-disclosure mt-3 border-t border-border pt-3">
          <summary className="text-[11px] font-bold text-foreground">Data behind picks</summary>
          <ul className="m-0 mt-2 list-none space-y-3 p-0">
            {plan.top_picks.map((pick) => (
              <li key={pick.listing_id} className="min-w-0">
                <p className="m-0 text-[12px] font-semibold text-foreground [overflow-wrap:anywhere]">
                  {pick.listing.name}
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {pick.based_on.map((source) => (
                    <Tag key={source} tone="neutral" className="max-w-full [overflow-wrap:anywhere]">
                      {source}
                    </Tag>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}

      <details className="concierge-disclosure mt-3 border-t border-border pt-3">
        <summary className="text-[11px] font-bold text-foreground">Limits &amp; reminders</summary>
        <ul className="m-0 mt-2 list-none space-y-2 p-0">
          {plan.disclaimers.map((item) => (
            <li key={item} className="flex items-start gap-2 text-[11px] leading-[1.5] text-muted-foreground">
              <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{item}</span>
            </li>
          ))}
        </ul>
      </details>
    </Panel>
  );
}

function PlanSkeleton() {
  return (
    <div className="mx-auto w-full max-w-xl space-y-3" aria-hidden="true">
      {[0, 1].map((row) => (
        <div key={row} className="rounded-[16px] border border-border bg-[var(--surface)] p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-5 w-2/3" />
          <Skeleton className="mt-2 h-3 w-1/2" />
          <div className="mt-5 grid grid-cols-3 gap-2">
            <Skeleton className="h-12 rounded-[12px]" />
            <Skeleton className="h-12 rounded-[12px]" />
            <Skeleton className="h-12 rounded-[12px]" />
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-16 rounded-[12px]" />
            <Skeleton className="h-16 rounded-[12px]" />
          </div>
        </div>
      ))}
    </div>
  );
}

function SignInPanel() {
  return (
    <section className="mx-auto max-w-xl rounded-[16px] border border-border bg-[var(--surface)] p-6 text-center md:p-8">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-full border border-border bg-[var(--surface-2)] text-[var(--primary-strong)]">
        <Lock size={20} aria-hidden="true" />
      </span>
      <h2 className="mb-0 mt-4 text-lg font-bold text-foreground">Sign in to plan your move</h2>
      <p className="mx-auto mb-0 mt-2 max-w-md text-sm leading-[1.55] text-muted-foreground">
        The concierge uses your account to search approved listings and keep your enquiry drafts
        private. It never sends anything without your confirmation.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link to="/auth">
            Sign in
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
        <span className="text-xs text-muted-foreground">New here? Create a student account in a minute.</span>
      </div>
    </section>
  );
}

function NoMatch({
  plan,
  onSuggestion,
}: {
  plan: ConciergePlan;
  onSuggestion: (suggestion: string) => void;
}) {
  const suggestions = plan.suggestions?.length
    ? plan.suggestions.slice(0, 3)
    : ["Increase your budget a little", "Search a wider area", "Keep food flexible"];

  return (
    <section className="mx-auto w-full max-w-2xl rounded-[16px] border border-border bg-[var(--surface)] px-6 py-10 text-center">
      <NoResultsIllustration className="mx-auto h-24 w-24 text-[var(--primary-strong)]" />
      <h2 className="mb-0 mt-4 text-lg font-bold text-foreground">
        No approved stay matched every filter
      </h2>
      <p className="mx-auto mb-0 mt-2 max-w-lg text-sm leading-[1.55] text-muted-foreground [overflow-wrap:anywhere]">
        {firstSentence(plan.summary)}
      </p>
      <div className="mx-auto mt-6 max-w-lg text-left">
        <p className="m-0 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          Relax this to try again
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => onSuggestion(suggestion)}
              aria-label={`Prefill form with: ${suggestion}`}
            >
              <Tag tone="teal" className="max-w-full [overflow-wrap:anywhere]">
                {suggestion}
              </Tag>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function ConciergePage() {
  const { user, ready } = useAccount();
  const [profile, setProfile] = useState<ConciergeProfile | null>(null);
  const [plan, setPlan] = useState<ConciergePlan | null>(null);
  const [running, setRunning] = useState(false);
  const [formVisible, setFormVisible] = useState(true);
  const [formKey, setFormKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notConfigured, setNotConfigured] = useState<string | null>(null);
  const [traceSteps, setTraceSteps] = useState<PlanStep[]>([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  const runRef = useRef(false);
  const revealTimer = useRef<number | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  function clearReveal() {
    if (revealTimer.current !== null) {
      window.clearTimeout(revealTimer.current);
      revealTimer.current = null;
    }
  }

  useEffect(() => {
    return () => {
      if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    };
  }, []);

  function finishPlan(next: ConciergePlan) {
    const nextDrafts: Record<string, string> = {};
    for (const draft of next.drafts) nextDrafts[draft.listing_id] = draft.message;
    for (const pick of next.top_picks) {
      if (nextDrafts[pick.listing_id] === undefined) nextDrafts[pick.listing_id] = "";
    }
    setDrafts(nextDrafts);
    setPlan(next);
    setVisibleCount(next.steps.length);
    setRunning(false);
    runRef.current = false;
    window.requestAnimationFrame(() => {
      resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function revealPlan(next: ConciergePlan) {
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion || next.steps.length === 0) {
      finishPlan(next);
      return;
    }

    setVisibleCount(0);
    let index = 0;
    const tick = () => {
      index += 1;
      setVisibleCount(index);
      if (index < next.steps.length) {
        revealTimer.current = window.setTimeout(tick, 180);
      } else {
        revealTimer.current = window.setTimeout(() => {
          revealTimer.current = null;
          finishPlan(next);
        }, 280);
      }
    };
    revealTimer.current = window.setTimeout(tick, 120);
  }

  async function startPlan(nextProfile: ConciergeProfile) {
    if (runRef.current) return;
    runRef.current = true;
    clearReveal();
    setProfile(nextProfile);
    setPlan(null);
    setRunning(true);
    setError(null);
    setNotConfigured(null);
    setTraceSteps([]);
    setVisibleCount(0);
    setDrafts({});
    setSentIds(new Set());
    setSendingId(null);
    setFormVisible(false);

    let revealing = false;
    try {
      const result = await runConcierge({ data: nextProfile });
      if (result.status === "not_configured") {
        setNotConfigured(result.message);
        return;
      }
      setTraceSteps(result.plan.steps);
      revealing = true;
      revealPlan(result.plan);
    } catch (caught) {
      setError(friendlyConciergeError(caught));
    } finally {
      if (!revealing) {
        runRef.current = false;
        setRunning(false);
      }
    }
  }

  function startOver() {
    clearReveal();
    runRef.current = false;
    setProfile(null);
    setPlan(null);
    setRunning(false);
    setFormVisible(true);
    setFormKey((key) => key + 1);
    setError(null);
    setNotConfigured(null);
    setTraceSteps([]);
    setVisibleCount(0);
    setDrafts({});
    setSentIds(new Set());
    setSendingId(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function refine() {
    setFormVisible(true);
    setFormKey((key) => key + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function applySuggestion(suggestion: string) {
    if (profile) setProfile(relaxProfile(profile, suggestion));
    refine();
  }

  async function sendEnquiry(listingId: string, message: string) {
    if (!user) {
      toast.error("Please sign in again to send your enquiry.");
      return;
    }
    if (sendingId) return;
    setSendingId(listingId);
    const { error: sendError } = await supabase
      .from("property_enquiries")
      .insert({ property_id: listingId, user_id: user.id, message });
    setSendingId(null);
    if (sendError) {
      toast.error(sendError.message);
      return;
    }
    toast.success("Enquiry sent to the owner");
    setSentIds((current) => new Set(current).add(listingId));
  }

  const traceVisible = running || error !== null || notConfigured !== null;
  const hasRoommates = Boolean(plan?.roommates && plan.roommates.length > 0);

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 md:px-10 md:py-12">
      <header className="page-intro mx-0 max-w-3xl [&_h1]:text-[clamp(28px,4vw,40px)] [&_p]:text-[15px]">
        <span className="eyebrow">Move Concierge</span>
        <h1 className="text-balance">
          Plan the whole move, <span className="text-[var(--primary-strong)]">not just the room.</span>
        </h1>
        <p className="text-muted-foreground">
          An AI agent that searches approved stays near NMITD, calculates the real monthly cost,
          checks the commute, finds roommate overlaps and prepares your visit checklist. It only
          uses app data, says when something is missing, and never sends anything without you.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Tag tone="teal">
            <CheckCircle2 size={12} aria-hidden="true" />
            Approved listings only
          </Tag>
          <Tag tone="teal">
            <Sparkles size={12} aria-hidden="true" />
            Real cost calculator
          </Tag>
          <Tag tone="teal">
            <ShieldCheck size={12} aria-hidden="true" />
            Drafts, never auto-sent
          </Tag>
        </div>
      </header>

      {!ready ? (
        <div className="mx-auto max-w-xl space-y-4" aria-hidden="true">
          <Skeleton className="h-11 w-56 rounded-[12px]" />
          <Skeleton className="h-72 rounded-[16px]" />
        </div>
      ) : !user ? (
        <SignInPanel />
      ) : (
        <>
          {formVisible ? (
            <div className="space-y-6 pt-2">
              {notConfigured && (
                <StateCard
                  tone="config"
                  title="Concierge isn't configured"
                  message={notConfigured}
                  detail="Add the AI key and restart the app, or edit your details and try again."
                  onRetry={() => {
                    if (profile) void startPlan(profile);
                  }}
                  onEdit={() => setNotConfigured(null)}
                />
              )}
              <ConciergePlanForm
                key={formKey}
                initial={profile}
                running={running}
                onSubmit={(next) => {
                  void startPlan(next);
                }}
              />
              {plan && (
                <div className="text-center">
                  <Button variant="ghost" onClick={() => setFormVisible(false)}>
                    <ArrowRight aria-hidden="true" />
                    Back to my plan
                  </Button>
                </div>
              )}
            </div>
          ) : traceVisible ? (
            <div className="space-y-6 pt-2">
              <ConciergeTrace
                steps={traceSteps}
                running={running}
                visibleCount={visibleCount}
              />
              {running && <PlanSkeleton />}
              {error && (
                <StateCard
                  tone="error"
                  title="Move Concierge couldn't finish"
                  message={error}
                  onRetry={() => {
                    if (profile) void startPlan(profile);
                  }}
                  onEdit={() => {
                    setError(null);
                    setFormVisible(true);
                  }}
                />
              )}
              {notConfigured && (
                <StateCard
                  tone="config"
                  title="Concierge isn't configured"
                  message={notConfigured}
                  detail="Add the AI key and restart the app, or edit your details and try again."
                  onRetry={() => {
                    if (profile) void startPlan(profile);
                  }}
                  onEdit={() => {
                    setNotConfigured(null);
                    setFormVisible(true);
                  }}
                />
              )}
            </div>
          ) : plan ? (
            <div ref={resultRef} className="scroll-mt-24 pt-8" aria-live="polite">
              <section
                className="rounded-[16px] border border-border bg-[var(--surface)] p-5 md:p-6"
                aria-label="Your plan"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-[var(--surface-2)] text-[var(--primary-strong)]">
                      <Bot size={18} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <span className="eyebrow">Your plan</span>
                      <h2 className="mb-0 mt-1 text-[18px] font-bold text-foreground">Ready to review</h2>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={refine}>
                      <SlidersHorizontal aria-hidden="true" />
                      Refine plan
                    </Button>
                    <Button size="sm" variant="ghost" onClick={startOver}>
                      <RotateCcw aria-hidden="true" />
                      Start over
                    </Button>
                  </div>
                </div>
                <p className="mb-0 mt-4 max-w-3xl text-sm leading-[1.55] text-foreground [overflow-wrap:anywhere]">
                  {firstSentence(plan.summary)}
                </p>
                {profile && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-border pt-4">
                    {profilePills(profile).map((pill) => (
                      <Tag key={pill} tone="neutral" className="max-w-full [overflow-wrap:anywhere]">
                        {pill}
                      </Tag>
                    ))}
                  </div>
                )}
              </section>

              <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-6">
                  {plan.top_picks.length > 0 ? (
                    <section id="top-picks" aria-label="Top picks" className="scroll-mt-24 space-y-6">
                      <div className="pt-8">
                        <SectionHeader
                          eyebrow="Ranked for you"
                          title="Top picks"
                          description="Sorted by fit, then real monthly cost."
                          className="mb-0 [&_h2]:text-2xl"
                        />
                      </div>
                      {plan.top_picks.map((pick) => (
                        <ConciergePickCard
                          key={pick.listing_id}
                          pick={pick}
                          draft={drafts[pick.listing_id] ?? ""}
                          onDraftChange={(value) =>
                            setDrafts((current) => ({ ...current, [pick.listing_id]: value }))
                          }
                          onSend={(message) => {
                            void sendEnquiry(pick.listing_id, message);
                          }}
                          sending={sendingId === pick.listing_id}
                          sent={sentIds.has(pick.listing_id)}
                        />
                      ))}
                    </section>
                  ) : (
                    <NoMatch plan={plan} onSuggestion={applySuggestion} />
                  )}
                </div>

                <aside className="min-w-0 space-y-3 lg:sticky lg:top-24 lg:self-start" aria-label="Plan details">
                  {hasRoommates && plan.roommates ? <RoommatePanel roommates={plan.roommates} /> : null}
                  <ChecklistPanel
                    title="Visit-day checklist"
                    description="Use this when you see the room in person."
                    items={plan.checklist.visit_day}
                    icon={ListChecks}
                    open={!hasRoommates}
                  />
                  <ChecklistPanel
                    title="Safety checklist before you pay"
                    description="Slow down if any of these feel off. A receipt and a written agreement matter."
                    items={plan.checklist.before_you_pay}
                    icon={ShieldCheck}
                  />
                  <HowDecidedPanel plan={plan} />
                </aside>
              </div>
            </div>
          ) : null}
        </>
      )}

      <footer className="mx-auto mt-10 flex max-w-3xl items-start justify-center gap-2 text-center text-xs text-muted-foreground">
        <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 [overflow-wrap:anywhere]">{CONCIERGE_FOOTER_LINE}</span>
      </footer>
      {user && (
        <p className="mb-0 mt-1 text-center text-xs text-muted-foreground">
          Plans are limited to 3 per 10 minutes so the concierge stays fair for everyone.
        </p>
      )}
    </main>
  );
}
