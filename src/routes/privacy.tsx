import { createFileRoute } from "@tanstack/react-router";
import { Lock, MessagesSquare, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { pageHead } from "@/lib/campus";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy & safety",
      "Your profile, contact details and conversations stay under your control on CampusConnect.",
    ),
  component: Privacy,
});

const sections = [
  {
    icon: Lock,
    title: "Your personal details stay private",
    body: "Email addresses, enrolment numbers and verification documents are not publicly listed. Documents can only be accessed by their owner and authorised institution administrators. Roommate discovery shows only opted-in, verified profiles and their shared preferences.",
  },
  {
    icon: MessagesSquare,
    title: "Your conversations belong to you",
    body: "Only conversation participants can access messages. Blocking a user prevents future messages. You can report a user or property to your institution's moderation team at any time.",
  },
  {
    icon: ShieldCheck,
    title: "Verification is not a guarantee",
    body: "Listings are reviewed, but you should visit in person, confirm ownership, review the agreement, and understand rent and deposit terms before making a payment. CampusConnect does not collect accommodation payments.",
  },
  {
    icon: SlidersHorizontal,
    title: "Your account, your preferences",
    body: "Update your information or switch off roommate discoverability from My Profile. Only approved institution administrators can change verification status or moderate listings.",
  },
];

function Privacy() {
  return (
    <div className="container py-16">
      <div className="max-w-2xl">
        <span className="eyebrow">Your trust matters</span>
        <h1 className="mt-4 text-4xl font-bold tracking-[-0.01em] sm:text-5xl">
          Privacy &amp; <span className="text-[var(--primary)]">safety.</span>
        </h1>
        <p className="mt-4 text-muted-foreground">
          Clear rules, private details, and no pressure to pay through the platform. Here&rsquo;s
          how we handle the things that matter.
        </p>
      </div>

      <div className="mt-12 grid gap-4 lg:grid-cols-2">
        {sections.map((section) => (
          <section
            key={section.title}
            className="rounded-[16px] border border-border bg-surface p-6"
          >
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-[var(--tint)] text-[var(--primary-strong)]">
              <section.icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-foreground">{section.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{section.body}</p>
          </section>
        ))}
      </div>

      <p className="mt-10 text-sm text-muted-foreground">
        Questions about your data or a safety concern? Reach out through your dashboard or email{" "}
        <a
          href="mailto:hello@campusconnect.app"
          className="text-[var(--primary-strong)] underline underline-offset-4"
        >
          hello@campusconnect.app
        </a>
        .
      </p>
    </div>
  );
}
