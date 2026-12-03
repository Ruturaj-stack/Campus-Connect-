import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Flag, Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { compatibility, pageHead } from "@/lib/campus";
export const Route = createFileRoute("/_authenticated/roommates")({
  head: () =>
    pageHead(
      "Find your roommate",
      "Meet verified students from your institution with compatible budgets, routines and lifestyles.",
    ),
  component: Roommates,
});
function Roommates() {
  const { user } = useAccount();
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
  const ranked = (people.data ?? [])
    .map((p) => ({ p, m: compatibility(mine.data ?? {}, p) }))
    .sort((a, b) => (b.m.score ?? -1) - (a.m.score ?? -1));
  async function request(id: string) {
    if (!user) return;
    const { error } = await supabase
      .from("roommate_requests")
      .insert({ sender_id: user.id, recipient_id: id });
    if (error) toast.error(error.message);
    else toast.success("Request sent");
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
  async function report(id: string) {
    if (!user) return;
    const reason = window.prompt("Why are you reporting this profile?");
    if (!reason) return;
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
    if (error) toast.error(error.message);
    else toast.success("Report sent to moderators");
  }
  return (
    <main className="container pb-16">
      <div className="page-intro reveal">
        <span className="eyebrow">YOUR PEOPLE ARE OUT THERE</span>
        <h1>Not just a roommate. Your kind of person.</h1>
        <p>
          Verified, discoverable students from your institution, ranked by budget 30%, location 20%,
          food 15%, lifestyle 15%, sleep 10% and sharing 10%.
        </p>
      </div>
      {!mine.data && !mine.isPending && (
        <div className="form-results form-feedback mb-6">
          Complete your preferences in My profile to see compatibility scores.
        </div>
      )}
      {people.isPending ? (
        <div className="loading">Finding compatible students…</div>
      ) : people.isError ? (
        <div className="error-state">Unable to load roommates.</div>
      ) : ranked.length ? (
        <div className="record-list">
          {ranked.map(({ p, m }) => (
            <div className="record" key={p.user_id}>
              <div>
                <h3>
                  {p.full_name} ·{" "}
                  {m.score === null ? "Not enough shared preferences" : `${m.score}% compatible`}
                </h3>
                <p>
                  {[p.course, p.academic_year].filter(Boolean).join(" · ")} · ₹{p.budget_min}–₹
                  {p.budget_max} · {p.preferred_location}
                </p>
                <p>
                  {m.shared.length ? `In common: ${m.shared.join(", ")}` : ""}
                  {m.different.length ? ` · Different: ${m.different.join(", ")}` : ""}
                </p>
                {p.bio && <p>{p.bio}</p>}
              </div>
              <div className="record-actions">
                <Button onClick={() => request(p.user_id)}>Send request</Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Report profile"
                  onClick={() => report(p.user_id)}
                >
                  <Flag />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Block user"
                  onClick={() => block(p.user_id)}
                >
                  <Ban />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Empty
          title="Your people are on their way"
          description="No verified, discoverable students from your institution yet. Make your own profile discoverable to be found first."
          action="Update my profile"
          to="/dashboard"
        />
      )}
    </main>
  );
}
