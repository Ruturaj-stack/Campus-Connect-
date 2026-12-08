import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, UserRoundPlus, Search, MessagesSquare, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/campus";

export const Route = createFileRoute("/how-it-works")({
  head: () =>
    pageHead(
      "How it works",
      "Find accommodation, connect with compatible roommates, and get settled with CampusConnect.",
    ),
  component: How,
});

const steps = [
  {
    icon: UserRoundPlus,
    title: "Create your space",
    text: "Register with your real email and confirm your account. Choose student or property owner, then complete your profile. Students submit their institution and enrolment details for verification.",
  },
  {
    icon: Search,
    title: "Explore what fits",
    text: "Search approved accommodation by location, budget, type, and amenities. Review photos, deposits, rules, and the true monthly cost. Or make your verified profile discoverable and find roommates with compatible preferences.",
  },
  {
    icon: MessagesSquare,
    title: "Start a conversation",
    text: "Send a property enquiry or roommate request. Accepted requests open a private conversation. Visit the property, agree on terms directly, and never transfer money before verifying who you're dealing with.",
  },
];

function How() {
  return (
    <div className="container py-16">
      <div className="mx-auto max-w-2xl text-center">
        <span className="eyebrow justify-center">Less searching. More living.</span>
        <h1 className="mt-4 text-4xl font-bold tracking-[-0.01em] sm:text-5xl">
          A simpler way to <span className="text-[var(--primary)]">feel at home.</span>
        </h1>
        <p className="mt-4 text-muted-foreground">
          Three calm steps between where you are and a place that feels like yours.
        </p>
      </div>

      <div className="mx-auto mt-14 max-w-4xl">
        {steps.map((step, index) => (
          <div key={step.title} className="relative flex gap-5 pb-10 last:pb-0">
            <div className="flex flex-col items-center">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[16px] border border-border bg-[var(--tint)] text-[var(--primary-strong)]">
                <step.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              {index < steps.length - 1 ? (
                <span className="mt-2 w-px flex-1 bg-border" aria-hidden="true" />
              ) : null}
            </div>
            <div className="pt-1">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--primary-strong)]">
                Step 0{index + 1}
              </span>
              <h2 className="mt-1 text-xl font-bold text-foreground">{step.title}</h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{step.text}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-14 max-w-4xl rounded-[16px] border border-border bg-surface p-8 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[16px] border border-accent-2/30 bg-accent-2/12 text-[var(--primary-strong)]-2">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-foreground">Have a room or property to share?</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Students can submit spare beds through Share a Room. Owners can create properties with
              photos, availability and transparent cost details. All submissions are reviewed before
              appearing publicly.
            </p>
            <Button asChild className="mt-5">
              <Link to="/auth">
                Get started
                <ArrowUpRight />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
