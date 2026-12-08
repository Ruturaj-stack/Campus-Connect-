import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRecordUpdates } from "@/hooks/use-record-updates";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import {
  LayoutDashboard,
  Search,
  Users,
  DoorOpen,
  Heart,
  Send,
  MessageCircle,
  Bell,
  UserRound,
  Building2,
  Inbox,
  ShieldCheck,
  LogOut,
  ArrowUpRight,
  Sparkles,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { PropertyCard } from "@/components/campus/property-card";
import { ListingGridSkeleton } from "@/components/campus/skeletons";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { ProfileForm } from "@/features/profile-form";
import { ShareRoom } from "@/features/share-room";
import { Messages } from "@/features/messages";
import { Requests } from "@/features/requests";
import { Notifications } from "@/features/notifications";
import { OwnerProperties, Enquiries } from "@/features/owner";
import { Admin } from "@/features/admin";
import { pageHead, type Row } from "@/lib/campus";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("My space", "Your CampusConnect overview, requests, messages and listings."),
  component: Dashboard,
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function ProfileCompletion({ profile }: { profile: Row<"profiles"> }) {
  const steps = [
    { label: "Add your full name", done: Boolean(profile.full_name) },
    { label: "Pick your institution", done: Boolean(profile.institution_id) },
    { label: "Add your course", done: Boolean(profile.course) },
    { label: "Add your academic year", done: Boolean(profile.academic_year) },
    { label: "Add your enrolment number", done: Boolean(profile.enrollment_number) },
    { label: "Add a profile photo", done: Boolean(profile.avatar_url) },
  ];
  const done = steps.filter((step) => step.done).length;
  const percent = Math.round((done / steps.length) * 100);
  const next = steps.find((step) => !step.done);

  if (percent === 100) {
    return (
      <div className="rounded-[16px] border border-[var(--success)]/30 bg-[var(--success-bg)] p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-success">
          <ShieldCheck className="h-4 w-4" />
          Your profile is complete
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          You&apos;re all set to connect with roommates and owners.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[16px] border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-[var(--primary)]" />
          Finish setting up your space
        </h2>
        <span className="text-[12px] font-semibold text-[var(--primary-strong)]">
          {percent}% complete
        </span>
      </div>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Profile completion"
      >
        <div
          className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {steps.map((step) => (
          <li
            key={step.label}
            className={`flex items-center gap-2 text-xs ${
              step.done ? "text-muted-foreground line-through" : "text-foreground"
            }`}
          >
            <span
              className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                step.done
                  ? "border-success/40 bg-success/15 text-success"
                  : "border-border text-transparent"
              }`}
            >
              <Check className="h-2.5 w-2.5" />
            </span>
            {step.label}
          </li>
        ))}
      </ul>
      {next ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Next: <span className="font-medium text-foreground">{next.label.toLowerCase()}</span> in
          My profile.
        </p>
      ) : null}
    </div>
  );
}

function Dashboard() {
  const { user } = useAccount();
  const [tab, setTab] = useState("overview");
  const [onboarding, setOnboarding] = useState(false);
  useRecordUpdates("notifications", `user_id=eq.${user?.id ?? ""}`, ["stats", user?.id], !!user);
  useRecordUpdates(
    "notifications",
    `user_id=eq.${user?.id ?? ""}`,
    ["account-details", user?.id],
    !!user,
  );

  const details = useQuery({
    queryKey: ["account-details", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [p, r] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .eq("id", user?.id ?? "")
          .single(),
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", user?.id ?? "")
          .single(),
      ]);
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      return { profile: p.data, role: r.data?.role ?? "student" };
    },
  });

  const stats = useQuery({
    queryKey: ["stats", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const id = user?.id ?? "";
      const [s, r, e] = await Promise.all([
        supabase
          .from("saved_properties")
          .select("*", { count: "exact", head: true })
          .eq("user_id", id),
        supabase
          .from("roommate_requests")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase
          .from("property_enquiries")
          .select("*", { count: "exact", head: true })
          .eq("status", "pending"),
      ]);
      if (s.error) throw s.error;
      if (r.error) throw r.error;
      if (e.error) throw e.error;
      return { saved: s.count ?? 0, requests: r.count ?? 0, enquiries: e.count ?? 0 };
    },
  });

  const saved = useQuery({
    queryKey: ["saved", user?.id],
    enabled: tab === "saved" && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("saved_properties")
        .select("properties(*,property_images(*))")
        .eq("user_id", user?.id ?? "");
      if (error) throw error;
      return data.map((d) => d.properties).filter((p) => p !== null);
    },
  });
  const savedIds = useMemo(() => (saved.data ?? []).map((p) => p.id), [saved.data]);
  const savedCosts = usePropertiesCosts(savedIds);

  if (details.isPending) return <div className="loading">Opening your space…</div>;
  if (details.isError || !details.data)
    return (
      <div className="container error-state">
        We couldn&apos;t load your account.{" "}
        <Button variant="link" onClick={() => details.refetch()}>
          Try again
        </Button>
      </div>
    );

  const { profile, role } = details.data;
  const admin = role === "college_admin" || role === "super_admin";
  const needsProfile = (!admin && !profile.institution_id) || onboarding;
  const nav = [
    { k: "overview", l: "Overview", i: LayoutDashboard },
    ...(role === "owner"
      ? [
          { k: "properties", l: "My properties", i: Building2 },
          { k: "enquiries", l: "Enquiries", i: Inbox },
        ]
      : [
          { k: "share", l: "Share a room", i: DoorOpen },
          { k: "saved", l: "Saved homes", i: Heart },
          { k: "requests", l: "My requests", i: Send },
        ]),
    ...(admin ? [{ k: "admin", l: "Administration", i: ShieldCheck }] : []),
    { k: "messages", l: "Messages", i: MessageCircle },
    { k: "notifications", l: "Notifications", i: Bell },
    { k: "profile", l: "My profile", i: UserRound },
  ];

  return (
    <div className="dashboard-layout">
      <aside className="sidebar" aria-label="Dashboard sections">
        <span className="eyebrow">My space</span>
        {nav.map((item) => (
          <Button
            key={item.k}
            variant="ghost"
            className={tab === item.k ? "selected" : ""}
            aria-current={tab === item.k ? "page" : undefined}
            onClick={() => setTab(item.k)}
          >
            <item.i />
            {item.l}
          </Button>
        ))}
        {role !== "owner" && (
          <>
            <div className="my-1 h-px bg-border" />
            <Button variant="ghost" asChild>
              <Link to="/explore">
                <Search />
                Explore stays
              </Link>
            </Button>
            <Button variant="ghost" asChild>
              <Link to="/roommates">
                <Users />
                Find roommates
              </Link>
            </Button>
          </>
        )}
        <div className="my-1 h-px bg-border" />
        <Button
          variant="ghost"
          onClick={async () => {
            const { error } = await supabase.auth.signOut();
            if (error) toast.error("Could not log out. Please try again.");
          }}
        >
          <LogOut />
          Log out
        </Button>
      </aside>

      <section className="dashboard-main reveal">
        {needsProfile || tab === "profile" ? (
          <ProfileForm
            profile={profile}
            accountRole={role}
            onStart={() => setOnboarding(true)}
            onComplete={() => {
              setOnboarding(false);
              setTab("overview");
            }}
          />
        ) : tab === "overview" ? (
          <>
            <div className="dashboard-top">
              <div>
                <h1>
                  {greeting()}, {profile.full_name.split(" ")[0] || "there"}.
                </h1>
                <p>
                  {role === "owner"
                    ? "Here's what's happening with your properties."
                    : "Here's what's happening in your next chapter."}
                </p>
              </div>
              <span className="status-badge">
                <ShieldCheck size={13} />
                Verification {profile.verification_status}
              </span>
            </div>

            {!admin ? <ProfileCompletion profile={profile} /> : null}

            <div className="stats-grid">
              <div className="stat">
                <span>{role === "owner" ? "Pending enquiries" : "Saved homes"}</span>
                <strong>
                  {stats.data ? (role === "owner" ? stats.data.enquiries : stats.data.saved) : "–"}
                </strong>
              </div>
              <div className="stat">
                <span>Pending requests</span>
                <strong>{stats.data?.requests ?? "–"}</strong>
              </div>
              <div className="stat">
                <span>Account</span>
                <strong className="capitalize text-2xl">{role.replace("_", " ")}</strong>
              </div>
            </div>

            <div className="mb-8 grid gap-3 sm:grid-cols-3">
              {role === "owner" ? (
                <>
                  <Button
                    variant="outline"
                    className="h-auto justify-start py-4"
                    onClick={() => setTab("properties")}
                  >
                    <Building2 className="text-[var(--primary)]" />
                    <span className="text-left">
                      <span className="block text-sm font-semibold">Manage listings</span>
                      <span className="block text-xs font-normal text-muted-foreground">
                        Update photos, rent and availability
                      </span>
                    </span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto justify-start py-4"
                    onClick={() => setTab("enquiries")}
                  >
                    <Inbox className="text-[var(--primary)]" />
                    <span className="text-left">
                      <span className="block text-sm font-semibold">Answer enquiries</span>
                      <span className="block text-xs font-normal text-muted-foreground">
                        Students are waiting to hear back
                      </span>
                    </span>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" className="h-auto justify-start py-4">
                    <Link to="/explore">
                      <Search className="text-[var(--primary)]" />
                      <span className="text-left">
                        <span className="block text-sm font-semibold">Explore stays</span>
                        <span className="block text-xs font-normal text-muted-foreground">
                          Verified places near your campus
                        </span>
                      </span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="h-auto justify-start py-4">
                    <Link to="/roommates">
                      <Users className="text-[var(--primary)]" />
                      <span className="text-left">
                        <span className="block text-sm font-semibold">Find a roommate</span>
                        <span className="block text-xs font-normal text-muted-foreground">
                          Matched on six everyday preferences
                        </span>
                      </span>
                    </Link>
                  </Button>
                </>
              )}
              <Button
                variant="outline"
                className="h-auto justify-start py-4"
                onClick={() => setTab("profile")}
              >
                <UserRound className="text-[var(--primary)]" />
                <span className="text-left">
                  <span className="block text-sm font-semibold">Polish your profile</span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    A complete profile gets better matches
                  </span>
                </span>
              </Button>
            </div>

            {role === "owner" ? (
              <OwnerProperties profile={profile} />
            ) : (
              <ShareRoom profile={profile} />
            )}
          </>
        ) : tab === "share" ? (
          <ShareRoom profile={profile} />
        ) : tab === "saved" ? (
          <>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <span className="eyebrow">Shortlist</span>
                <h2 className="mt-2 text-2xl font-bold">Saved homes.</h2>
              </div>
              <Link
                to="/explore"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary)]"
              >
                Find more
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            {saved.isPending ? (
              <ListingGridSkeleton count={3} />
            ) : saved.isError ? (
              <div className="error-state">
                Unable to load saved homes.{" "}
                <Button variant="link" onClick={() => saved.refetch()}>
                  Try again
                </Button>
              </div>
            ) : saved.data?.length ? (
              <div className="property-grid">
                {saved.data.map((p) => (
                  <PropertyCard
                    key={p.id}
                    property={p}
                    costs={savedCosts.data?.[p.id] ?? null}
                    costsLoading={savedCosts.isPending}
                  />
                ))}
              </div>
            ) : (
              <Empty
                title="Save the places you love"
                description="Tap the heart on any stay to keep it here, ready for a second look."
              />
            )}
          </>
        ) : tab === "requests" ? (
          <Requests />
        ) : tab === "messages" ? (
          <Messages />
        ) : tab === "notifications" ? (
          <Notifications />
        ) : tab === "properties" ? (
          <OwnerProperties profile={profile} />
        ) : tab === "enquiries" ? (
          <Enquiries />
        ) : tab === "admin" && admin ? (
          <Admin profile={profile} global={role === "super_admin"} />
        ) : null}
      </section>
    </div>
  );
}
