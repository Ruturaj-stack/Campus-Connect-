import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";
export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy & safety",
      `Your profile, contact details and conversations stay under your control on ${BRAND_NAME}.`,
    ),
  component: Privacy,
});
function Privacy() {
  return (
    <main className="container content-page">
      <span className="eyebrow">YOUR TRUST MATTERS</span>
      <h1>Privacy & safety.</h1>
      <h2>Your personal details stay private.</h2>
      <p>
        Email addresses, enrollment numbers and verification documents are not publicly listed.
        Documents can only be accessed by their owner and authorized institution administrators.
        Roommate discovery shows only opted-in, verified profiles and their shared preferences.
      </p>
      <h2>Your conversations belong to you.</h2>
      <p>
        Only conversation participants can access messages. Blocking a user prevents future
        messages. You can report a user or property to the institution’s moderation team.
      </p>
      <h2>Verification is not a guarantee.</h2>
      <p>
        Listings are reviewed, but you should visit in person, confirm ownership, review the
        agreement, and understand rent and deposit terms before making a payment. {BRAND_NAME} does
        not collect accommodation payments.
      </p>
      <h2>Your account and preferences.</h2>
      <p>
        Update your information or switch off roommate discoverability from My Profile. Only
        approved institution administrators can change verification status or moderate listings.
      </p>
    </main>
  );
}
