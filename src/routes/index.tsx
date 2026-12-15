import { useMemo, useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bus,
  CheckCircle2,
  Clock3,
  Coffee,
  HeartHandshake,
  House,
  MapPin,
  MessageCircle,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PropertyCard } from "@/components/campus/property-card";
import { SectionHeader } from "@/components/campus/section-header";
import { ListingGridSkeleton } from "@/components/campus/skeletons";
import { CountUp } from "@/components/campus/count-up";
import { EmptyState } from "@/components/campus/empty";
import { Tag } from "@/components/campus/tag";
import { CompatibilityRing } from "@/components/campus/compatibility-ring";
import { institutionsOptions, propertiesOptions } from "@/features/data";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Rooms and roommates near NMITD",
      "Find verified student rooms and compatible roommates near NMITD, Dombivli. Broker-free, student-checked, and easy to compare.",
    ),
  component: Home,
  loader: ({ context }) => context.queryClient.ensureQueryData(propertiesOptions),
});

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`reveal ${className}`.trim()}>{children}</div>;
}

const safetyChecklist = [
  "Visit the room in person before paying anything.",
  "Ask what the rent includes: food, Wi-Fi, electricity, laundry.",
  "Confirm deposit amount and refund rules in writing.",
  "Talk to the owner or current tenants, not just a listing photo.",
  "Check the walk/auto route to NMITD at the time you'll travel.",
];

const faqs = [
  [
    `Is ${BRAND_NAME} only for NMITD students?`,
    "It's built around NMITD and nearby areas in Dombivli first, so the listings and roommate matches stay relevant to your actual commute.",
  ],
  [
    "How are listings checked?",
    "Owners and students submit details, and listings are reviewed before they go live. You should still visit the place and confirm the terms yourself before paying.",
  ],
  [
    "Does it cost anything?",
    "Browsing rooms and roommate profiles is free for students. No broker cut, no surprise platform fee.",
  ],
  [
    "Can I list a spare room or PG?",
    "Yes. Create an owner account, add the details and photos, and submit it for review. Once approved, students can find it.",
  ],
  [
    "What if I don't find a perfect match?",
    "New listings come in over time. Save the ones you like, widen your budget a little, or check back after a few days.",
  ],
] as const;

function Home() {
  const navigate = useNavigate();
  const loaderData = Route.useLoaderData();
  const listings = useQuery({ ...propertiesOptions, placeholderData: loaderData });
  const institutions = useQuery(institutionsOptions);

  const [location, setLocation] = useState("");
  const [type, setType] = useState("");
  const [budget, setBudget] = useState("");

  const approved = listings.data ?? [];
  const featured = approved.slice(0, 3);
  const heroListing = approved[0];
  const featuredIds = useMemo(() => featured.map((p) => p.id), [featured]);
  const costsQuery = usePropertiesCosts(featuredIds);

  const stats = [
    { value: approved.length, label: "Rooms listed", suffix: "" },
    { value: institutions.data?.length ?? 0, label: "Campuses covered", suffix: "" },
    {
      value: approved.filter((p) => p.amenities?.length).length,
      label: "Listings with details",
      suffix: "",
    },
  ].filter((s) => s.value > 0);

  return (
    <>
      <section className="hero">
        <div className="container hero-content">
          <Reveal className="flex flex-col gap-5 md:gap-6">
            <span className="eyebrow">Near NMITD, Dombivli</span>
            <div className="space-y-4">
              <h1 className="max-w-[760px] text-[clamp(2.4rem,5.2vw,3.5rem)] font-extrabold leading-[1.1] tracking-[-0.01em] text-foreground">
                Find your <span className="text-[var(--primary-strong)]">space.</span>
                <br />
                Find your <span className="text-[var(--primary-strong)]">people.</span>
              </h1>
              <p className="hero-lead max-w-[560px] text-muted-foreground">
                Rooms, PGs, and flatmates near NMITD, without broker drama. Real listings, clear
                costs, and people you can actually talk to.
              </p>
            </div>

            <form
              className="home-search mt-2"
              onSubmit={(event) => {
                event.preventDefault();
                navigate({
                  to: "/explore",
                  search: {
                    ...(location.trim() ? { location: location.trim(), q: location.trim() } : {}),
                    ...(type ? { type } : {}),
                    ...(budget ? { budget, maxRent: Number(budget) } : {}),
                  },
                });
              }}
            >
              <div className="search-field">
                <MapPin />
                <div>
                  <label htmlFor="home-location">Area or landmark</label>
                  <input
                    id="home-location"
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    placeholder="Shelar Nagar, Dombivli East"
                    autoComplete="off"
                  />
                </div>
              </div>
              <div className="search-field">
                <House />
                <div>
                  <label htmlFor="home-type">Room type</label>
                  <select
                    id="home-type"
                    value={type}
                    onChange={(event) => setType(event.target.value)}
                  >
                    <option value="">Any type</option>
                    <option>PG</option>
                    <option>Private room</option>
                    <option>Shared room</option>
                    <option>Flat</option>
                    <option>Hostel</option>
                  </select>
                </div>
              </div>
              <div className="search-field">
                <Wallet />
                <div>
                  <label htmlFor="home-budget">Max budget</label>
                  <select
                    id="home-budget"
                    value={budget}
                    onChange={(event) => setBudget(event.target.value)}
                  >
                    <option value="">Any budget</option>
                    <option value="5000">Up to ₹5,000</option>
                    <option value="8000">Up to ₹8,000</option>
                    <option value="12000">Up to ₹12,000</option>
                    <option value="20000">Up to ₹20,000</option>
                  </select>
                </div>
              </div>
              <Button type="submit" size="lg">
                <Search />
                Search rooms
              </Button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button variant="outline" asChild>
                <Link to="/concierge">
                  <Sparkles aria-hidden="true" />
                  Plan my move
                </Link>
              </Button>
              <span className="max-w-[360px] text-sm text-muted-foreground">
                Rooms, real monthly costs, roommate overlaps and a visit checklist in one plan.
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 shrink-0 text-[var(--primary-strong)]"
                  aria-hidden="true"
                />
                Listings reviewed before going live
              </span>
              <span className="inline-flex items-center gap-2">
                <Users
                  className="h-4 w-4 shrink-0 text-[var(--primary-strong)]"
                  aria-hidden="true"
                />
                Roommate matching for students
              </span>
              <span className="inline-flex items-center gap-2">
                <BadgeCheck
                  className="h-4 w-4 shrink-0 text-[var(--primary-strong)]"
                  aria-hidden="true"
                />
                No broker fee
              </span>
            </div>
          </Reveal>

          <Reveal className="hero-visual">
            <div className="relative pt-4 pr-2">
              <div className="absolute -top-1 right-0 z-10 rotate-[6deg]">
                <span className="sticker">Made for NMITD</span>
              </div>
              {heroListing ? (
                <div className="rounded-[16px] border border-border bg-[var(--surface)] p-3 shadow-[var(--shadow-card)]">
                  <div className="mb-3 flex items-center gap-3 pr-28">
                    <span className="mono-label">Featured room</span>
                  </div>
                  <PropertyCard
                    property={heroListing}
                    costs={costsQuery.data?.[heroListing.id] ?? null}
                    costsLoading={costsQuery.isPending}
                    className="hero-feature-card"
                  />
                  <p className="mt-3 mb-0 px-1 text-[12px] text-muted-foreground">
                    Near campus · approved listings for NMITD students
                  </p>
                </div>
              ) : (
                <div className="rounded-[16px] border border-border bg-[var(--surface)] p-6 shadow-[var(--shadow-card)]">
                  <div className="pattern-teal aspect-[4/3] rounded-[12px] border border-border" />
                  <p className="mt-4 font-semibold text-foreground">
                    Rooms near NMITD will show up here.
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Owners can list a place and students can find it, no middleman.
                  </p>
                  <Button asChild className="mt-4" variant="secondary">
                    <Link to="/auth">List a room</Link>
                  </Button>
                </div>
              )}
            </div>
          </Reveal>
        </div>
      </section>

      {stats.length > 0 && (
        <section className="container section-tight">
          <div className="stats-band">
            {stats.map((stat) => (
              <div key={stat.label} className="stat">
                <strong>
                  <CountUp to={stat.value} suffix={stat.suffix} />
                </strong>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <SectionHeader
            eyebrow="How it works"
            title="Three simple steps."
            description="No long forms, no broker calls. Just the basics done properly."
          />
          <div className="steps-grid">
            {[
              {
                icon: Search,
                title: "Search near campus",
                text: "Filter by area, budget, and room type. See what’s actually available near NMITD.",
              },
              {
                icon: MessageCircle,
                title: "Talk and visit",
                text: "Message the owner or check details, then visit the place before you decide.",
              },
              {
                icon: House,
                title: "Move in with clarity",
                text: "Know the rent, deposit, and rules upfront so there are no awkward surprises later.",
              },
            ].map((step, index) => (
              <Reveal key={step.title} className="step-card">
                <span className="step-number">0{index + 1}</span>
                <div className="step-icon">
                  <step.icon size={20} />
                </div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="container section">
        <SectionHeader
          eyebrow="Featured rooms"
          title="A few places to start."
          description="Real listings from the community. Photos and details come straight from owners."
          action={
            <Link to="/explore">
              See all rooms <ArrowUpRight size={15} />
            </Link>
          }
        />
        {listings.isPending ? (
          <ListingGridSkeleton count={3} />
        ) : listings.isError ? (
          <div className="error-state">
            Couldn't load rooms right now.{" "}
            <Button variant="link" onClick={() => listings.refetch()}>
              Try again
            </Button>
          </div>
        ) : featured.length ? (
          <div className="property-grid">
            {featured.map((property) => (
              <Reveal key={property.id}>
                <PropertyCard
                  property={property}
                  costs={costsQuery.data?.[property.id] ?? null}
                  costsLoading={costsQuery.isPending}
                />
              </Reveal>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No rooms listed yet."
            description="Be the first to add a student-friendly place near NMITD, or check back soon."
            action="List a room"
            to="/auth"
          />
        )}
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <SectionHeader
            eyebrow="Why students use it"
            title="Built for the real NMITD search."
            description="Small things that save time, money, and stress when you’re moving."
            align="left"
          />
          <div className="bento-grid">
            <Reveal className="bento-card bento-featured">
              <div className="bento-icon">
                <ShieldCheck size={20} />
              </div>
              <h3>Checked before you see it</h3>
              <p>
                Listings are reviewed before they appear. That means fewer fake photos and less
                wasted travel.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Tag tone="teal">Reviewed</Tag>
                <Tag tone="neutral">Owner details</Tag>
                <Tag tone="neutral">Real photos</Tag>
              </div>
            </Reveal>
            <Reveal className="bento-card">
              <div className="bento-icon">
                <Wallet size={20} />
              </div>
              <h3>Clear monthly cost</h3>
              <p>Rent is shown upfront. Compare places without guessing the basics.</p>
            </Reveal>
            <Reveal className="bento-card">
              <div className="bento-icon">
                <Bus size={20} />
              </div>
              <h3>Near your daily route</h3>
              <p>Search by local areas around Dombivli so your commute to NMITD stays sane.</p>
            </Reveal>
            <Reveal className="bento-card bento-wide">
              <div className="bento-icon">
                <Users size={20} />
              </div>
              <h3>Roommates, not randoms</h3>
              <p>
                Find someone who matches your budget, routine, and food habits before you share a
                room.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="tag tag-neutral">
                  <Coffee size={12} /> Lifestyle
                </span>
                <span className="tag tag-neutral">
                  <Moon size={12} /> Sleep routine
                </span>
                <span className="tag tag-neutral">
                  <Wallet size={12} /> Budget
                </span>
              </div>
            </Reveal>
            <Reveal className="bento-card bento-wide">
              <div className="bento-icon">
                <HeartHandshake size={20} />
              </div>
              <h3>Made by students, for students</h3>
              <p>
                {BRAND_NAME} started as a simple fix for a real NMITD problem: finding a decent room
                shouldn’t depend on luck.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="container section roommate-band" style={{ paddingTop: 0 }}>
        <Reveal className="roommate-art">
          <div className="rounded-[16px] border border-border bg-[var(--surface)] p-4 md:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="eyebrow">Sample profiles</span>
              <span className="text-[12px] text-muted-foreground">How matching looks</span>
            </div>
            <div className="space-y-3">
              {[
                {
                  initials: "AR",
                  name: "Asha R.",
                  meta: "MMS - 1st year",
                  budget: "Rs 6-8k",
                  score: 92,
                  habits: ["Early riser", "Veg", "Quiet study"],
                },
                {
                  initials: "MK",
                  name: "Mehul K.",
                  meta: "PGDM - 1st year",
                  budget: "Rs 7-9k",
                  score: 88,
                  habits: ["Night owl", "Non-veg", "Gym"],
                },
                {
                  initials: "SP",
                  name: "Sneha P.",
                  meta: "MMS - 2nd year",
                  budget: "Rs 5-7k",
                  score: 84,
                  habits: ["Weekday study", "Veg", "Tidy room"],
                },
              ].map((profile, index) => (
                <div
                  key={profile.name}
                  className="rounded-[14px] border border-border bg-card p-4 shadow-[0_4px_14px_rgba(14,42,43,.04)]"
                  style={{ marginLeft: index === 1 ? 14 : index === 2 ? 28 : 0 }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-[var(--tint)] font-sans text-sm font-bold text-[var(--primary-strong)]">
                        {profile.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="m-0 text-sm font-bold text-foreground">{profile.name}</p>
                        <p className="m-0 text-xs text-muted-foreground">{profile.meta}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-border bg-secondary px-2.5 py-1 font-mono text-[11px] text-foreground">
                      {profile.budget}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {profile.habits.map((habit) => (
                      <span
                        key={habit}
                        className="rounded-full border border-border bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-muted-foreground"
                      >
                        {habit}
                      </span>
                    ))}
                  </div>
                  <div className="mt-3">
                    <CompatibilityRing score={profile.score} size={44} label="match" />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-[14px] border border-border bg-secondary/50 p-4">
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary-strong)]">
                <Users size={18} />
              </div>
              <div>
                <p className="m-0 text-sm font-bold text-foreground">
                  Find a roommate before you move.
                </p>
                <p className="m-0 mt-1 text-xs text-muted-foreground">
                  Budget, routine, and habits, in one place.
                </p>
              </div>
            </div>
          </div>
        </Reveal>
        <Reveal className="roommate-copy">
          <span className="eyebrow">Roommate finder</span>
          <h2 className="mt-3">A good room is better with the right person.</h2>
          <p className="mt-4 max-w-[520px]">
            See preferences up front: budget range, food, sleep schedule, and sharing style. Less
            awkward guessing, more honest matches.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className="inline-flex items-center rounded-full border border-border bg-[var(--surface)] px-3 py-2 text-[13px] font-medium text-foreground">
              Early bird / night owl
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-[var(--surface)] px-3 py-2 text-[13px] font-medium text-foreground">
              Veg / non-veg
            </span>
            <span className="inline-flex items-center rounded-full border border-border bg-[var(--surface)] px-3 py-2 text-[13px] font-medium text-foreground">
              Shared budget
            </span>
          </div>
          <Button asChild className="mt-6">
            <Link to="/roommates">
              Find roommates <ArrowUpRight />
            </Link>
          </Button>
        </Reveal>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container split-panel">
          <Reveal className="panel p-6 md:p-8">
            <span className="eyebrow">Before you pay</span>
            <h2 className="mt-3">Safety checklist.</h2>
            <p className="mt-3 max-w-[520px]">A quick check can save a lot of money and stress.</p>
            <ul className="mt-6 space-y-3">
              {safetyChecklist.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-foreground">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal className="panel-soft p-6 md:p-8">
            <span className="eyebrow">Why we built this</span>
            <h2 className="mt-3">A small project for a real campus problem.</h2>
            <p className="mt-4">
              {BRAND_NAME} started because finding a room near NMITD usually meant WhatsApp
              forwards, broker calls, and a lot of guessing. We wanted one calm place where students
              could see options, compare them, and talk to real people.
            </p>
            <p className="mt-4">
              It’s still simple on purpose. If a listing helps a student move in with confidence,
              it’s doing its job.
            </p>
            <div className="mt-6 flex items-center gap-3 rounded-[14px] border border-border bg-[var(--surface)] p-4">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary-strong)]">
                <Clock3 className="h-5 w-5" />
              </div>
              <div>
                <p className="mb-0 text-sm font-bold text-foreground">Built around NMITD life</p>
                <p className="mb-0 text-sm text-muted-foreground">
                  Walk, auto, train. Real student routines.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="container section" style={{ paddingTop: 0 }}>
        <div className="steps-header">
          <span className="eyebrow justify-center">Questions students ask</span>
          <h2>Good to know.</h2>
        </div>
        <div className="faq-list">
          {faqs.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-inner">
          <div>
            <span className="eyebrow">Ready when you are</span>
            <h2 className="mt-3">Find a place that feels right.</h2>
            <p>Browse rooms near NMITD or list a place for students.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link to="/explore">
                Find a room <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/auth">List your place</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
