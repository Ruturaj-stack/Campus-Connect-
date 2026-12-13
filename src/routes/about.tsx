import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";
export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "Our story",
      `${BRAND_NAME} brings student accommodation and roommate connections into one college-centered community.`,
    ),
  component: About,
});
function About() {
  return (
    <main className="container content-page reveal">
      <span className="eyebrow">A BETTER BEGINNING, TOGETHER</span>
      <h1>New city. Familiar feeling.</h1>
      <p>
        Moving for college is a big step. Finding a trustworthy home and people you feel comfortable
        with shouldn’t make it harder.
      </p>
      <p>
        {BRAND_NAME} brings student-friendly accommodation, roommate discovery, and spare-room
        sharing into one institution-centered community. We’re starting with NMITD, with space for
        more colleges to join.
      </p>
      <h2>Connection without the uncertainty.</h2>
      <p>
        We believe trust must be earned. Student verification and accommodation moderation are
        reviewed, private contact information stays private, and compatibility scores explain what
        you have in common.
      </p>
      <h2>For students. For owners. For colleges.</h2>
      <p>
        Students can find a place or share one. Owners can offer accommodation and manage enquiries.
        College administrators can verify students, review submissions, and help keep the community
        safe.
      </p>
      <Button asChild>
        <Link to="/auth">Join your next chapter</Link>
      </Button>
    </main>
  );
}
