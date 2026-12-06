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
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { PropertyCard } from "@/components/campus/property-card";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { ProfileForm } from "@/features/profile-form";
import { ShareRoom } from "@/features/share-room";
import { Messages } from "@/features/messages";
import { Requests } from "@/features/requests";
import { Notifications } from "@/features/notifications";
import { OwnerProperties, Enquiries } from "@/features/owner";
import { Admin } from "@/features/admin";
import { pageHead } from "@/lib/campus";
export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("My space", "Your CampusConnect overview, requests, messages and listings."),
  component: Dashboard,
});
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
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
        We couldn’t load your account.{" "}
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
    <main className="dashboard-layout">
      <aside className="sidebar">
        <span className="eyebrow">MY SPACE</span>
        {nav.map((n) => (
          <Button
            key={n.k}
            variant="ghost"
            className={tab === n.k ? "selected" : ""}
            onClick={() => setTab(n.k)}
          >
            <n.i />
            {n.l}
          </Button>
        ))}
        {role !== "owner" && (
          <>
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
                    ? "Here’s what’s happening with your properties."
                    : "Here’s what’s happening in your next chapter."}
                </p>
              </div>
              <span className="status-badge">
                <ShieldCheck size={13} />
                Verification {profile.verification_status}
              </span>
            </div>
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
            <h2 className="section-title">Saved homes.</h2>
            {saved.isPending ? (
              <div className="loading">Loading…</div>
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
                description="Tap the heart on any stay to keep it here."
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
    </main>
  );
}
