import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Heart, ShieldCheck, Users, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/campus";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "Our story",
      "CampusConnect brings student accommodation and roommate connections into one college-centred community.",
    ),
  component: About,
});

const values = [
  {
    icon: ShieldCheck,
    title: "Trust is earned",
    text: "Student verification and accommodation moderation are reviewed by people, not auto-granted badges.",
  },
  {
    icon: Users,
    title: "People before places",
    text: "A room is only half the story. We help you find the people who make a new city feel familiar.",
  },
  {
    icon: GraduationCap,
    title: "Built around campuses",
    text: "An institution-centred network keeps your student community close and your search relevant.",
  },
  {
    icon: Heart,
    title: "Clarity, not pressure",
    text: "Real costs, private contact details and no payment requests through the platform. Ever.",
  },
];

function About() {
  return (
    <div className="container py-16">
      <div className="max-w-3xl">
        <span className="eyebrow">A better beginning, together</span>
        <h1 className="mt-4 text-4xl font-bold tracking-[-0.01em] sm:text-5xl">
          New city. <span className="text-[var(--primary)]">Familiar feeling.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
          Moving for college is a big step. Finding a trustworthy home and people you feel
          comfortable with shouldn&rsquo;t make it harder.
        </p>
      </div>

      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {values.map((value) => (
          <div
            key={value.title}
            className="rounded-[16px] border border-border bg-surface flex gap-4 p-6 shadow-[var(--shadow-soft)]"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-[var(--tint)] text-[var(--primary-strong)]">
              <value.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-foreground">{value.title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{value.text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="prose-card mx-auto mt-12 max-w-3xl">
        <h2 className="mt-0">One community, three kinds of people.</h2>
        <p>
          CampusConnect brings student-friendly accommodation, roommate discovery, and spare-room
          sharing into one institution-centred community. We&rsquo;re starting with NMITD, with
          space for more colleges to join.
        </p>
        <p>
          Students can find a place or share one. Owners can offer accommodation and manage
          enquiries. College administrators can verify students, review submissions, and help keep
          the community safe.
        </p>
        <p className="mb-0">
          We believe trust must be earned. That&rsquo;s why verification is reviewed, private
          contact information stays private, and compatibility scores explain exactly what you have
          in common.
        </p>
      </div>

      <div className="mt-12 flex flex-wrap justify-center gap-3">
        <Button asChild size="lg">
          <Link to="/auth">
            Join your next chapter
            <ArrowUpRight />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/how-it-works">See how it works</Link>
        </Button>
      </div>
    </div>
  );
}
