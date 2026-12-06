import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { MapPin, Flag, House } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActualCostCalculator } from "@/components/campus/cost-calculator/ActualCostCalculator";
import { supabase } from "@/integrations/supabase/client";
import { imageUrl, propertyOptions } from "@/features/data";
import { useAccount } from "@/features/account";
import { pageHead } from "@/lib/campus";
export const Route = createFileRoute("/properties/$id")({
  head: () =>
    pageHead(
      "Student stay details",
      "Photos, rent, deposit, amenities and availability for this CampusConnect stay.",
    ),
  component: Detail,
  loader: ({ context, params }) => context.queryClient.ensureQueryData(propertyOptions(params.id)),
});
function Detail() {
  const { id } = Route.useParams();
  const { user } = useAccount();
  const [urls, setUrls] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  // Bridge the server-prefetched loader data into the client cache so the
  // first hydration render matches the SSR HTML (avoids a loading flash).
  const loaderData = Route.useLoaderData();
  const q = useQuery({ ...propertyOptions(id), placeholderData: loaderData });
  useEffect(() => {
    if (q.data) Promise.all(q.data.property_images.map((i) => imageUrl(i.url))).then(setUrls);
  }, [q.data]);
  if (q.isPending) return <div className="loading">Loading this stay…</div>;
  if (q.isError) return <div className="container error-state">Unable to load this property.</div>;
  const p = q.data;
  if (!p)
    return (
      <main className="container content-page">
        <h1>This stay isn’t available.</h1>
        <Button asChild>
          <Link to="/explore">Explore other stays</Link>
        </Button>
      </main>
    );
  async function enquire() {
    if (!user || !p) return;
    const { error } = await supabase
      .from("property_enquiries")
      .insert({ property_id: p.id, user_id: user.id, message });
    if (error) toast.error(error.message);
    else {
      toast.success("Enquiry sent to the owner");
      setMessage("");
    }
  }
  async function report() {
    if (!user || !p) return;
    const reason = window.prompt("What’s wrong with this listing?");
    if (!reason) return;
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      property_id: p.id,
      institution_id: p.institution_id,
      reason,
    });
    if (error) toast.error(error.message);
    else toast.success("Thanks — moderators will review it.");
  }
  return (
    <main className="container pt-8">
      <div className="detail-gallery">
        {urls.length ? (
          urls.slice(0, 3).map((u) => <img key={u} src={u} alt={p.name} />)
        ) : (
          <div className="loading">
            <House size={40} />
          </div>
        )}
      </div>
      <div className="detail-columns">
        <div>
          <span className="eyebrow">{p.type.toUpperCase()}</span>
          <h1>{p.name}</h1>
          <p className="flex gap-2 items-center">
            <MapPin size={15} />
            {p.location}
          </p>
          <p>{p.description}</p>
          <h2>Amenities</h2>
          <div className="preference-pills">
            {p.amenities.map((a) => (
              <span key={a}>{a}</span>
            ))}
            {p.food && <span>Food included</span>}
            {p.ac && <span>AC</span>}
            {p.furnished && <span>Furnished</span>}
          </div>
          {p.rules && (
            <>
              <h2>House rules</h2>
              <p>{p.rules}</p>
            </>
          )}
          <p>Listed by {p.owner || "the owner"}. Always visit and verify before paying.</p>
        </div>
        <aside className="rent-panel">
          <strong>₹{p.rent.toLocaleString("en-IN")}</strong> / month
          <p>
            Deposit ₹{p.deposit.toLocaleString("en-IN")} · {p.available_beds} beds available
            {p.available_from ? ` · from ${p.available_from}` : ""}
          </p>
          {user ? (
            <>
              <textarea
                className="field"
                aria-label="Message to owner"
                placeholder="Hi, is a bed available from next month?"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
              />
              <Button onClick={enquire} disabled={!message.trim()}>
                Send enquiry
              </Button>
              <Button variant="ghost" onClick={report}>
                <Flag />
                Report listing
              </Button>
            </>
          ) : (
            <Button asChild>
              <Link to="/auth">Sign in to enquire</Link>
            </Button>
          )}
        </aside>
      </div>
      <ActualCostCalculator property={p} />
    </main>
  );
}
