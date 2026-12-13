import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";
export const Route = createFileRoute("/how-it-works")({
  head: () =>
    pageHead(
      "How it works",
      `Find accommodation, connect with compatible roommates, and get settled with ${BRAND_NAME}.`,
    ),
  component: How,
});
function How() {
  return (
    <main className="container content-page reveal">
      <span className="eyebrow">LESS SEARCHING. MORE LIVING.</span>
      <h1>A simpler way to feel at home.</h1>
      <h2>01 — Create your space</h2>
      <p>
        Register with your real email and confirm your account. Choose student or property owner,
        then complete your profile. Students submit their institution and enrollment details for
        verification.
      </p>
      <h2>02 — Explore what fits</h2>
      <p>
        Search approved accommodation by location, budget, type, and amenities. Review photos,
        deposits, rules, and availability. Or make your verified student profile discoverable and
        find roommates with compatible preferences.
      </p>
      <h2>03 — Start a conversation</h2>
      <p>
        Send a property enquiry or roommate request. Accepted roommate requests open a private
        conversation. Visit the property, agree on terms directly, and never transfer money before
        verifying who you’re dealing with.
      </p>
      <h2>Have a room or property to share?</h2>
      <p>
        Students can submit spare beds through Share a Room. Owners can create properties with
        photos and availability. All submissions are reviewed before appearing publicly.
      </p>
      <Button asChild>
        <Link to="/auth">Get started</Link>
      </Button>
    </main>
  );
}
