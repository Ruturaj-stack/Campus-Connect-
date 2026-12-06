import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowRight,
  MapPin,
  Search,
  Wallet,
  House,
  ShieldCheck,
  Users,
  SlidersHorizontal,
  Heart,
  GraduationCap,
  Check,
  Leaf,
  Coffee,
  Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/campus/empty";
import { PropertyCard } from "@/components/campus/property-card";
import { propertiesOptions } from "@/features/data";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import { pageHead } from "@/lib/campus";
export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Student accommodation, a better beginning",
      "Find student-friendly accommodation and compatible roommates with CampusConnect. Find your space. Find your people.",
    ),
  component: Home,
  loader: ({ context }) => context.queryClient.ensureQueryData(propertiesOptions),
});
function Home() {
  const reducedMotion = useReducedMotion();
  const [category, setCategory] = useState("All stays");
  const [location, setLocation] = useState("");
  const [type, setType] = useState("");
  const [budget, setBudget] = useState("");
  const navigate = useNavigate();
  // Bridge the server-prefetched loader data into the client cache so the
  // first hydration render matches the SSR HTML (avoids a loading flash).
  const loaderData = Route.useLoaderData();
  const listings = useQuery({ ...propertiesOptions, placeholderData: loaderData });
  const visible = listings.data
    ?.filter((p) => category === "All stays" || p.type === category)
    .slice(0, 3);
  const visibleIds = useMemo(() => (visible ?? []).map((p) => p.id), [visible]);
  const costsQuery = usePropertiesCosts(visibleIds);
  return (
    <main>
      <section className="hero">
        <img
          className="hero-image"
          src="/campus-home.jpg"
          alt="A sunlit, welcoming co-living apartment with a green sofa and study space"
        />
        <div className="container hero-content">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.6 }}
          >
            <div className="hero-eyebrow">A NEW CITY. A NEW CHAPTER. YOUR PEOPLE.</div>
            <h1>
              Your next chapter
              <br />
              starts with the
              <br />
              <em>right place.</em>
            </h1>
            <p>
              Discover student-friendly accommodation, meet compatible
              <br className="hidden md:block" /> roommates, and find a place that feels like home.
            </p>
            <div className="hero-actions">
              <Button className="hero-primary" asChild>
                <Link to="/explore">
                  Explore accommodation
                  <ArrowUpRight />
                </Link>
              </Button>
              <Button className="hero-secondary" variant="outline" asChild>
                <Link to="/roommates">
                  <Users />
                  Find your roommate
                </Link>
              </Button>
            </div>
            <div className="hero-note">
              <ShieldCheck size={15} />
              Thoughtfully connected. College-centered. Student-first.
            </div>
          </motion.div>
        </div>
        <div className="hero-caption">
          <div className="caption-icon">
            <MapPin size={17} />
          </div>
          <span>
            More than a place to stay.<small>A place to belong.</small>
          </span>
        </div>
      </section>
      <div className="container search-band">
        <form
          className="home-search"
          onSubmit={(e) => {
            e.preventDefault();
            navigate({ to: "/explore", search: { location, type, budget } });
          }}
        >
          <div className="search-field">
            <MapPin />
            <div>
              <label htmlFor="home-location">Where are you headed?</label>
              <input
                id="home-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="College, area or city"
              />
            </div>
          </div>
          <div className="search-field">
            <House />
            <div>
              <label htmlFor="home-type">Your kind of space</label>
              <select id="home-type" value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All accommodation</option>
                <option>PG</option>
                <option>Private room</option>
                <option>Shared room</option>
                <option>Flat</option>
                <option>Hostel</option>
                <option>Studio apartment</option>
              </select>
            </div>
          </div>
          <div className="search-field">
            <Wallet />
            <div>
              <label htmlFor="home-budget">Monthly budget</label>
              <select id="home-budget" value={budget} onChange={(e) => setBudget(e.target.value)}>
                <option value="">Choose your budget</option>
                <option value="5000">Up to ₹5,000</option>
                <option value="10000">Up to ₹10,000</option>
                <option value="15000">Up to ₹15,000</option>
                <option value="25000">Up to ₹25,000</option>
              </select>
            </div>
          </div>
          <Button type="submit">
            <Search />
            Find my space
          </Button>
        </form>
        <div className="trust-strip">
          <span>
            <ShieldCheck />
            College-centered verification
          </span>
          <span>
            <Users />
            Roommates who get you
          </span>
          <span>
            <House />
            Spaces for student life
          </span>
          <span>
            <Heart />A community, not just a room
          </span>
        </div>
      </div>
      <section className="container section">
        <div className="section-header">
          <div>
            <span className="eyebrow">A SPACE THAT FEELS LIKE YOU</span>
            <h2>Good places. Great beginnings.</h2>
            <p>Find your everyday comfort, close to your campus.</p>
          </div>
          <Link to="/explore">
            Explore all stays
            <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="category-tabs">
          {["All stays", "PG", "Private room", "Shared room", "Flat", "Hostel"].map((c) => (
            <Button
              key={c}
              variant={category === c ? "default" : "outline"}
              onClick={() => setCategory(c)}
            >
              {c}
            </Button>
          ))}
        </div>
        {listings.isPending ? (
          <div className="loading">Finding available stays…</div>
        ) : listings.isError ? (
          <div className="error-state">
            We couldn’t load stays.{" "}
            <Button variant="link" onClick={() => listings.refetch()}>
              Try again
            </Button>
          </div>
        ) : visible?.length ? (
          <div className="property-grid">
            {visible.map((p) => (
              <PropertyCard
                key={p.id}
                property={p}
                costs={costsQuery.data?.[p.id] ?? null}
                costsLoading={costsQuery.isPending}
              />
            ))}
          </div>
        ) : (
          <Empty
            title="The first great stays are on their way"
            description="Our community is just getting started. Have a student-friendly space? Be the first to welcome a new chapter."
            action="List your property"
            to="/auth"
          />
        )}
      </section>
      <section className="steps-band section">
        <div className="container">
          <div className="steps-header">
            <span className="eyebrow">LESS SEARCHING. MORE LIVING.</span>
            <h2>Your next chapter, in three steps.</h2>
            <p>A little less uncertainty. A lot more possibility.</p>
          </div>
          <div className="steps-grid">
            {[
              {
                icon: Search,
                title: "Find your space",
                text: "Explore student-friendly stays near your college. Filter by what matters to you.",
              },
              {
                icon: Users,
                title: "Find your people",
                text: "Meet roommates with shared routines, budgets, and ideas of what home feels like.",
              },
              {
                icon: House,
                title: "Make yourself at home",
                text: "Connect with your owner or roommate, ask the right questions, and start your next chapter.",
              },
            ].map((s, i) => (
              <motion.div
                key={s.title}
                initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: reducedMotion ? 0 : i * 0.1, duration: reducedMotion ? 0 : 0.5 }}
              >
                <span className="step-number">0{i + 1}</span>
                <div className="step-icon">
                  <s.icon size={23} />
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      <section className="container section roommate-band">
        <div className="roommate-art">
          <img
            src="/campus-home.jpg"
            alt="A shared living space for study, coffee and conversation"
            loading="lazy"
          />
          <div className="art-label">
            <Users size={25} />
            <span>
              A shared space. A real connection.<small>Because the people make the place.</small>
            </span>
          </div>
        </div>
        <div className="roommate-copy">
          <span className="eyebrow">YOUR PEOPLE ARE OUT THERE</span>
          <h2>
            Not just a roommate.
            <br />
            <em>Your kind of person.</em>
          </h2>
          <p>
            Early bird or night owl? Quiet evenings or coffee conversations? Find someone whose
            everyday fits yours.
          </p>
          <div className="preference-pills">
            <span>
              <Coffee size={12} className="inline mr-1" />
              Lifestyle
            </span>
            <span>
              <Moon size={12} className="inline mr-1" />
              Sleep routine
            </span>
            <span>
              <Leaf size={12} className="inline mr-1" />
              Food preferences
            </span>
            <span>Shared budget</span>
          </div>
          <Button asChild>
            <Link to="/roommates">
              Find my roommate
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </section>
      <section className="steps-band section">
        <div className="container">
          <div className="steps-header">
            <span className="eyebrow">BUILT AROUND STUDENT LIFE</span>
            <h2>A little more peace of mind.</h2>
          </div>
          <div className="steps-grid">
            {[
              {
                icon: GraduationCap,
                title: "Your campus, your community",
                text: "An institution-centered network that keeps your student community close.",
              },
              {
                icon: ShieldCheck,
                title: "Trust is earned",
                text: "Student profiles and property submissions go through a verification process. No automatic trust badges.",
              },
              {
                icon: SlidersHorizontal,
                title: "Your preferences matter",
                text: "Transparent matching, private contact details, and control over who can discover your profile.",
              },
            ].map((s) => (
              <div key={s.title}>
                <div className="step-icon">
                  <s.icon size={24} />
                </div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="container section">
        <div className="steps-header">
          <span className="eyebrow">A FEW THINGS YOU MIGHT BE WONDERING</span>
          <h2>Let’s clear things up.</h2>
        </div>
        <div className="faq-list">
          {[
            [
              "Who can join CampusConnect?",
              "Students and property owners can create an account. Students select their institution and submit their enrollment information for manual verification.",
            ],
            [
              "How are roommates matched?",
              "We compare budget (30%), location (20%), food (15%), lifestyle (15%), sleep schedule (10%), and sharing preferences (10%). Missing preferences are excluded rather than guessed.",
            ],
            [
              "Are all properties verified?",
              "Only administratively approved listings appear in discovery. Always visit a property and confirm terms directly before making any payment.",
            ],
            [
              "Can I list a spare bed in my room?",
              "Yes. Create a student account and choose Share a Room in your dashboard. Your submission is reviewed before it becomes visible.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="cta-band">
        <div className="container cta-inner">
          <div>
            <h2>A new chapter deserves a good beginning.</h2>
            <p>Your space. Your people. Your CampusConnect.</p>
          </div>
          <Button asChild>
            <Link to="/auth">
              Find where you belong
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
