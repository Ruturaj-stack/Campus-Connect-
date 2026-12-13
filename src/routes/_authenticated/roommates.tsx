import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Flag,
  Ban,
  MapPin,
  Wallet,
  Coffee,
  Moon,
  Leaf,
  Sparkles,
  UserRoundPlus,
  Users,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { EmptyIllustration } from "@/components/campus/illustrations";
import { ProfileCardSkeleton } from "@/components/campus/skeletons";
import { CompatibilityRing } from "@/components/campus/compatibility-ring";
import { ReportDialog } from "@/components/campus/report-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { compatibility, pageHead } from "@/lib/campus";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/costConfig";

export const Route = createFileRoute("/_authenticated/roommates")({
  head: () =>
    pageHead(
      "Find your roommate",
      "Meet verified students from your institution with compatible budgets, routines and lifestyles.",
    ),
  component: Roommates,
});

const MAX_BUDGET = 40000;

function Roommates() {
  const { user } = useAccount();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [maxBudget, setMaxBudget] = useState(MAX_BUDGET);
  const [sameFood, setSameFood] = useState(false);
  const [sameSleep, setSameSleep] = useState(false);

  const mine = useQuery({
    queryKey: ["preferences", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_profiles")
        .select("*")
        .eq("user_id", user?.id ?? "")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const people = useQuery({
    queryKey: ["discover"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("discover_students");
      if (error) throw error;
      return data;
    },
  });

  const ranked = useMemo(
    () =>
      (people.data ?? [])
        .map((person) => ({ person, match: compatibility(mine.data ?? {}, person) }))
        .sort((a, b) => (b.match.score ?? -1) - (a.match.score ?? -1)),
    [people.data, mine.data],
  );

  const filtered = ranked.filter(({ person }) => {
    const term = search.trim().toLowerCase();
    if (term) {
      const haystack =
        `${person.full_name} ${person.course} ${person.preferred_location}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    if (maxBudget < MAX_BUDGET && person.budget_min > maxBudget) return false;
    if (sameFood && mine.data && person.food !== mine.data.food) return false;
    if (sameSleep && mine.data && person.sleep_schedule !== mine.data.sleep_schedule) return false;
    return true;
  });

  async function request(id: string) {
    if (!user) return;
    const { error } = await supabase
      .from("roommate_requests")
      .insert({ sender_id: user.id, recipient_id: id });
    if (error) toast.error(error.message);
    else {
      toast.success("Request sent", { description: "We'll let you know when they reply." });
      void qc.invalidateQueries({ queryKey: ["requests"] });
    }
  }

  async function block(id: string) {
    if (!user) return;
    const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: id });
    if (error) toast.error(error.message);
    else {
      toast.success("User blocked");
      people.refetch();
    }
  }

  async function report(id: string, reason: string) {
    if (!user) return;
    const { data: me } = await supabase
      .from("profiles")
      .select("institution_id")
      .eq("id", user.id)
      .single();
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      reported_user_id: id,
      reason,
      institution_id: me?.institution_id ?? null,
    });
    if (error) {
      toast.error(error.message);
      throw error;
    }
    toast.success("Report sent to moderators");
  }

  return (
    <div className="container pb-12 md:pb-20">
      <div className="page-intro">
        <span className="eyebrow">MEET YOUR PEOPLE</span>
        <h1>Roommates who match your routine.</h1>
        <p>
          Verified students from your institution. Compare budget, food, sleep, and routine before
          you connect.
        </p>
      </div>

      {!mine.data && !mine.isPending && (
        <div className="form-feedback mb-6 flex flex-wrap items-center justify-between gap-3">
          <span>Complete your preferences to see compatibility and better matches.</span>
          <Button asChild size="sm">
            <Link to="/dashboard">Update my profile</Link>
          </Button>
        </div>
      )}

      <div className="mb-7 grid gap-4 rounded-[16px] border border-border bg-[var(--surface)] p-5 lg:grid-cols-[1.4fr_1fr_auto]">
        <div>
          <Label htmlFor="roommate-search" className="field-label m-0">
            Search by name, course, or area
          </Label>
          <input
            id="roommate-search"
            className="field mt-1.5"
            placeholder="e.g. Aditi, Computer Science, Andheri"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="roommate-budget" className="field-label m-0">
              Their budget fits under
            </Label>
            <span className="text-[12px] font-semibold text-[var(--primary-strong)]">
              {maxBudget >= MAX_BUDGET ? "Any" : formatINR(maxBudget)}
            </span>
          </div>
          <Slider
            id="roommate-budget"
            aria-label="Maximum roommate budget"
            className="mt-3"
            min={3000}
            max={MAX_BUDGET}
            step={500}
            value={[maxBudget]}
            onValueChange={(values) => {
              const next = values[0];
              if (typeof next === "number") setMaxBudget(next);
            }}
          />
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <button
            type="button"
            aria-pressed={sameFood}
            onClick={() => setSameFood((value) => !value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              sameFood
                ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary-strong)]"
                : "border-border bg-[var(--surface)] text-muted-foreground hover:text-foreground",
            )}
          >
            <Leaf className="h-3.5 w-3.5" />
            Same food
          </button>
          <button
            type="button"
            aria-pressed={sameSleep}
            onClick={() => setSameSleep((value) => !value)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
              sameSleep
                ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary-strong)]"
                : "border-border bg-[var(--surface)] text-muted-foreground hover:text-foreground",
            )}
          >
            <Moon className="h-3.5 w-3.5" />
            Same sleep
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground m-0">
          <span className="font-semibold text-foreground">{filtered.length}</span>{" "}
          {filtered.length === 1 ? "student" : "students"} you could live with
        </p>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Ranked by compatibility
        </span>
      </div>

      {people.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <ProfileCardSkeleton key={index} />
          ))}
        </div>
      ) : people.isError ? (
        <div className="error-state flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <span>Couldn't load roommates right now.</span>
          <Button variant="outline" onClick={() => people.refetch()}>
            Try again
          </Button>
        </div>
      ) : filtered.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ person, match }) => {
            const initials = person.full_name
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part.charAt(0).toUpperCase())
              .join("");
            const isUrl = /^https?:\/\//.test(person.avatar_url);
            return (
              <article
                key={person.user_id}
                className="flex flex-col rounded-[16px] border border-border bg-[var(--surface)] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--primary)] font-sans text-sm font-bold text-[var(--primary-foreground)]">
                      {isUrl ? (
                        <img
                          src={person.avatar_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initials || "CC"
                      )}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-foreground m-0">
                        {person.full_name}
                      </h2>
                      <p className="truncate text-xs text-muted-foreground m-0 mt-0.5">
                        {[person.course, person.academic_year].filter(Boolean).join(" · ") ||
                          "Student"}
                      </p>
                    </div>
                  </div>
                  <CompatibilityRing score={match.score} size={52} />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {person.preferred_location ? (
                    <Badge variant="secondary">
                      <MapPin className="h-3 w-3" />
                      {person.preferred_location}
                    </Badge>
                  ) : null}
                  <Badge variant="secondary">
                    <Wallet className="h-3 w-3" />₹{person.budget_min.toLocaleString("en-IN")}–
                    {person.budget_max.toLocaleString("en-IN")}
                  </Badge>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
                  {person.food ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-[var(--surface)] px-1.5 py-0.5">
                      <Leaf className="h-3 w-3" />
                      {person.food}
                    </span>
                  ) : null}
                  {person.lifestyle ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-[var(--surface)] px-1.5 py-0.5">
                      <Coffee className="h-3 w-3" />
                      {person.lifestyle}
                    </span>
                  ) : null}
                  {person.sleep_schedule ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-border bg-[var(--surface)] px-1.5 py-0.5">
                      <Moon className="h-3 w-3" />
                      {person.sleep_schedule}
                    </span>
                  ) : null}
                </div>

                {person.bio ? (
                  <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{person.bio}</p>
                ) : null}

                {match.shared.length ? (
                  <p className="mt-2 text-xs text-[var(--success)]">
                    In common: {match.shared.slice(0, 3).join(", ")}
                  </p>
                ) : null}

                <div className="mt-auto flex items-center gap-2 pt-4">
                  <Button className="flex-1" onClick={() => request(person.user_id)}>
                    <UserRoundPlus className="h-4 w-4" />
                    Connect
                  </Button>
                  <ReportDialog
                    title={`Report ${person.full_name}`}
                    description="Reports are private and go straight to moderators."
                    onSubmit={(reason) => report(person.user_id, reason)}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label="Report profile">
                        <Flag className="h-4 w-4" />
                      </Button>
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Block user"
                    onClick={() => block(person.user_id)}
                  >
                    <Ban className="h-4 w-4" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : ranked.length ? (
        <div className="empty-state">
          <EmptyIllustration className="empty-illustration text-[var(--foreground)]" />
          <h3>No one matches those filters yet</h3>
          <p>Try widening the budget or turning off a preference to see more students.</p>
          <Button
            variant="outline"
            onClick={() => {
              setSearch("");
              setMaxBudget(MAX_BUDGET);
              setSameFood(false);
              setSameSleep(false);
            }}
          >
            Reset filters
          </Button>
        </div>
      ) : (
        <div className="empty-state">
          <EmptyIllustration className="empty-illustration text-[var(--foreground)]" />
          <h3>No roommates here yet.</h3>
          <p>
            No verified, discoverable students from your institution yet. Make your own profile
            discoverable to be found first.
          </p>
          <Button asChild>
            <Link to="/dashboard">
              <Users className="h-4 w-4" />
              Update my profile
            </Link>
          </Button>
        </div>
      )}

      <p className="mt-8 flex items-center justify-center gap-2 text-center text-xs text-muted-foreground">
        <Sparkles className="h-3.5 w-3.5" />
        Compatibility is a guide, not a verdict. A short conversation tells you more than a score.
      </p>
    </div>
  );
}
