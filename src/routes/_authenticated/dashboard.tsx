import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRecordUpdates } from "@/hooks/use-record-updates";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import {
  LayoutDashboard,
  House,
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
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from "lucide-react";
import {
  badgeAriaLabel,
  EMPTY_SIDEBAR_COUNTS,
  fetchSidebarCounts,
  formatBadgeCount,
  type SidebarBadgeKey,
} from "@/lib/sidebar-badges";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { PropertyCard } from "@/components/campus/property-card";
import { ListingGridSkeleton } from "@/components/campus/skeletons";
import { GlowCard, StatCard } from "@/components/campus/primitives";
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
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => pageHead("My space", `Your ${BRAND_NAME} overview, requests, messages and listings.`),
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
  const [collapsed, setCollapsed] = useState(false);

  useRecordUpdates("notifications", `user_id=eq.${user?.id ?? ""}`, ["stats", user?.id], !!user);
  useRecordUpdates(
    "notifications",
    `user_id=eq.${user?.id ?? ""}`,
    ["account-details", user?.id],
    !!user,
  );
  useRecordUpdates("notifications", `user_id=eq.${user?.id ?? ""}`, ["sidebar-counts"], !!user);
  useRecordUpdates(
    "roommate_requests",
    `recipient_id=eq.${user?.id ?? ""}`,
    ["sidebar-counts"],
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

  const sidebarRole = details.data?.role;
  const isAdminRole = sidebarRole === "college_admin" || sidebarRole === "super_admin";
  const adminInstitutionScope =
    sidebarRole === "super_admin" ? null : (details.data?.profile.institution_id ?? null);

  const sidebarCounts = useQuery({
    queryKey: ["sidebar-counts", user?.id, sidebarRole, adminInstitutionScope],
    enabled: !!user && !!details.data,
    refetchInterval: isAdminRole ? 30_000 : false,
    queryFn: () =>
      fetchSidebarCounts({
        userId: user!.id,
        isAdmin: isAdminRole,
        isOwner: sidebarRole === "owner",
        institutionId: adminInstitutionScope,
      }),
  });

  if (details.isPending) return <div className="loading">Opening your space...</div>;
  if (details.isError || !details.data)
    return (
      <div className="container error-state">
        We couldn't load your account.{" "}
        <Button variant="link" onClick={() => details.refetch()}>
          Try again
        </Button>
      </div>
    );

  const savedCount = saved.data ? saved.data.length : (stats.data?.saved ?? 0);
  const { profile, role } = details.data;
  const admin = role === "college_admin" || role === "super_admin";
  const needsProfile = (!admin && !profile.institution_id) || onboarding;
  const badgeCounts = sidebarCounts.data ?? EMPTY_SIDEBAR_COUNTS;
  const nav: {
    k: string;
    l: string;
    i: LucideIcon;
    badgeKey?: SidebarBadgeKey;
    urgent?: boolean;
  }[] = [
    { k: "overview", l: "Overview", i: LayoutDashboard },
    ...(role === "owner"
      ? [
          { k: "properties", l: "My properties", i: Building2 },
          { k: "enquiries", l: "Enquiries", i: Inbox, badgeKey: "enquiries" as const },
        ]
      : [
          { k: "share", l: "Share a room", i: DoorOpen },
          { k: "saved", l: "Saved homes", i: Heart },
          { k: "requests", l: "My requests", i: Send, badgeKey: "requests" as const },
        ]),
    ...(admin
      ? [{ k: "admin", l: "Administration", i: ShieldCheck, badgeKey: "admin" as const }]
      : []),
    { k: "messages", l: "Messages", i: MessageCircle, badgeKey: "messages", urgent: true },
    { k: "notifications", l: "Notifications", i: Bell, badgeKey: "notifications" },
    { k: "profile", l: "My profile", i: UserRound },
  ];

  return (
    <main className={collapsed ? "dashboard-layout is-collapsed" : "dashboard-layout"}>
      <aside className={collapsed ? "sidebar is-collapsed" : "sidebar"}>
        <div className="sidebar-header">
          <span className="eyebrow">MY SPACE</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </Button>
        </div>
        <Button
          variant="ghost"
          title={collapsed ? "Home" : undefined}
          aria-label={collapsed ? "Home" : undefined}
          asChild
        >
          <Link to="/">
            <span className="sidebar-icon-wrap">
              <House />
            </span>
            <span className="sidebar-label">Home</span>
          </Link>
        </Button>
        {nav.map((n) => {
          const Icon = n.i;
          const count = n.badgeKey ? badgeCounts[n.badgeKey] : 0;
          const badgeText = formatBadgeCount(count);
          const ariaCount = n.badgeKey && count > 0 ? badgeAriaLabel(n.badgeKey, count) : undefined;
          return (
            <Button
              key={n.k}
              variant="ghost"
              className={tab === n.k ? "selected" : ""}
              title={collapsed ? (ariaCount ? `${n.l} (${ariaCount})` : n.l) : undefined}
              aria-label={collapsed ? (ariaCount ? `${n.l}, ${ariaCount}` : n.l) : undefined}
              onClick={() => setTab(n.k)}
            >
              <span className="sidebar-icon-wrap">
                <Icon />
                {collapsed && badgeText && (
                  <span
                    className={n.urgent ? "sidebar-badge-corner is-urgent" : "sidebar-badge-corner"}
                    aria-label={ariaCount}
                  >
                    {badgeText}
                  </span>
                )}
              </span>
              <span className="sidebar-label">{n.l}</span>
              {!collapsed && badgeText && (
                <span
                  className={n.urgent ? "sidebar-badge is-urgent" : "sidebar-badge"}
                  aria-label={ariaCount}
                >
                  {badgeText}
                </span>
              )}
            </Button>
          );
        })}
        {role !== "owner" && (
          <>
            <Button
              variant="ghost"
              title={collapsed ? "Explore stays" : undefined}
              aria-label={collapsed ? "Explore stays" : undefined}
              asChild
            >
              <Link to="/explore">
                <span className="sidebar-icon-wrap">
                  <Search />
                </span>
                <span className="sidebar-label">Explore stays</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              title={collapsed ? "Find roommates" : undefined}
              aria-label={collapsed ? "Find roommates" : undefined}
              asChild
            >
              <Link to="/roommates">
                <span className="sidebar-icon-wrap">
                  <Users />
                </span>
                <span className="sidebar-label">Find roommates</span>
              </Link>
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          title={collapsed ? "Log out" : undefined}
          aria-label={collapsed ? "Log out" : undefined}
          onClick={async () => {
            const { error } = await supabase.auth.signOut();
            if (error) toast.error("Could not log out. Please try again.");
          }}
        >
          <span className="sidebar-icon-wrap">
            <LogOut />
          </span>
          <span className="sidebar-label">Log out</span>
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
                <span className="eyebrow">OVERVIEW</span>
                <h1 className="mt-2">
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

            <div className="stats-grid">
              {role === "owner" ? (
                <>
                  <StatCard
                    label="Active listings"
                    value={stats.data?.saved ?? "-"}
                    hint="Properties currently visible to students"
                    icon={<DoorOpen className="h-4 w-4" />}
                  />
                  <StatCard
                    label="Pending enquiries"
                    value={stats.data?.enquiries ?? "-"}
                    hint="Students waiting to hear back"
                    icon={<Inbox className="h-4 w-4" />}
                  />
                  <StatCard
                    label="Account"
                    value={profile.verification_status}
                    hint={role.replace("_", " ")}
                    icon={<ShieldCheck className="h-4 w-4" />}
                  />
                </>
              ) : (
                <>
                  <StatCard
                    label="Saved homes"
                    value={stats.data?.saved ?? "-"}
                    hint="Places you've kept to decide later"
                    icon={<Heart className="h-4 w-4" />}
                  />
                  <StatCard
                    label="Open requests"
                    value={stats.data?.requests ?? "-"}
                    hint="Roommate requests still pending"
                    icon={<Send className="h-4 w-4" />}
                  />
                  <StatCard
                    label="Account"
                    value={profile.verification_status}
                    hint={role.replace("_", " ")}
                    icon={<UserRound className="h-4 w-4" />}
                  />
                </>
              )}
            </div>

            <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <GlowCard className="p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="eyebrow">NEXT STEP</span>
                    <h2 className="mt-3 text-2xl font-bold">Make your next move easy.</h2>
                    <p className="mt-2 max-w-[520px] text-sm text-muted-foreground">
                      {needsProfile
                        ? "Finish your profile so we can show better matches and verified details."
                        : role === "owner"
                          ? "Keep your listing fresh and reply to enquiries quickly. Students notice."
                          : "Explore verified stays, save a few, and message when one feels right."}
                    </p>
                  </div>
                  <Sparkles className="hidden h-5 w-5 text-[var(--accent)] sm:block" />
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  {needsProfile ? (
                    <Button onClick={() => setTab("profile")}>Complete profile</Button>
                  ) : role === "owner" ? (
                    <Button onClick={() => setTab("properties")}>
                      Manage listings
                      <ArrowUpRight className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button asChild>
                      <Link to="/explore">
                        Explore stays
                        <ArrowUpRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  )}
                  {role !== "owner" && (
                    <Button variant="ghost" asChild>
                      <Link to="/roommates">Find roommates</Link>
                    </Button>
                  )}
                </div>
                <div className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary)]">
                      <Check className="h-3 w-3" />
                    </span>
                    Profile{" "}
                    {profile.institution_id ? "connected to your campus" : "needs a few details"}
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary)]">
                      <Check className="h-3 w-3" />
                    </span>
                    Verification: {profile.verification_status}
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary)]">
                      <Check className="h-3 w-3" />
                    </span>
                    {role === "owner"
                      ? "Add photos to get better enquiries"
                      : "Set preferences to improve roommate matches"}
                  </div>
                </div>
              </GlowCard>

              <GlowCard className="p-7">
                <span className="eyebrow">QUICK LINKS</span>
                <div className="mt-4 space-y-3">
                  {(role === "owner"
                    ? [
                        {
                          label: "Check enquiries",
                          description: "Reply while students are deciding.",
                          to: null,
                          tab: "enquiries",
                          icon: Inbox,
                        },
                        {
                          label: "Messages",
                          description: "Keep conversations in one place.",
                          to: null,
                          tab: "messages",
                          icon: MessageCircle,
                        },
                        {
                          label: "Your profile",
                          description: "Update details and verification.",
                          to: null,
                          tab: "profile",
                          icon: UserRound,
                        },
                      ]
                    : [
                        {
                          label: "Saved homes",
                          description: "Compare places you liked.",
                          to: null,
                          tab: "saved",
                          icon: Heart,
                        },
                        {
                          label: "Messages",
                          description: "Follow up with owners and roommates.",
                          to: null,
                          tab: "messages",
                          icon: MessageCircle,
                        },
                        {
                          label: "Find roommates",
                          description: "Meet students with a similar routine.",
                          to: "/roommates" as const,
                          tab: null,
                          icon: Users,
                        },
                      ]
                  ).map((item) => {
                    const Icon = item.icon;
                    const inner = (
                      <>
                        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--tint)] text-[var(--primary)]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-foreground">
                            {item.label}
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            {item.description}
                          </span>
                        </span>
                        <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                      </>
                    );
                    return item.to ? (
                      <Link
                        key={item.label}
                        to={item.to}
                        className="flex items-start gap-3 rounded-[14px] border border-border p-3 transition-colors hover:bg-secondary/60"
                      >
                        {inner}
                      </Link>
                    ) : (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => item.tab && setTab(item.tab)}
                        className="flex w-full items-start gap-3 rounded-[14px] border border-border p-3 text-left transition-colors hover:bg-secondary/60"
                      >
                        {inner}
                      </button>
                    );
                  })}
                </div>
              </GlowCard>
            </div>

            <div className="mt-8">
              {role === "owner" ? (
                <OwnerProperties profile={profile} />
              ) : (
                <ShareRoom profile={profile} />
              )}
            </div>
          </>
        ) : tab === "share" ? (
          <ShareRoom profile={profile} />
        ) : tab === "saved" ? (
          <>
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="eyebrow">SHORTLIST</span>
                <div className="mt-2 flex flex-wrap items-center gap-2.5">
                  <h2 className="m-0 text-2xl font-bold">Saved homes.</h2>
                  <span
                    className="inline-flex min-w-7 items-center justify-center rounded-full border border-border bg-secondary px-2.5 py-0.5 text-xs font-bold tabular-nums text-foreground"
                    aria-label={`${savedCount} saved ${savedCount === 1 ? "home" : "homes"}`}
                  >
                    {savedCount}
                  </span>
                </div>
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
                title="No saved homes yet"
                description="Tap the heart on a place you like and it'll wait here for you."
                action="Explore stays"
                to="/explore"
              />
            )}
          </>
        ) : tab === "requests" ? (
          <Requests />
        ) : tab === "messages" ? (
          <Messages />
        ) : tab === "notifications" ? (
          <Notifications />
        ) : tab === "properties" && role === "owner" ? (
          <OwnerProperties profile={profile} />
        ) : tab === "enquiries" && role === "owner" ? (
          <Enquiries />
        ) : tab === "admin" && admin ? (
          <Admin profile={profile} global={role === "super_admin"} />
        ) : null}
      </section>
    </main>
  );
}
