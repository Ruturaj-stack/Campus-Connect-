import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import { createFileRoute, Link, ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  MapPin,
  House,
  ChevronRight,
  Share2,
  Scale,
  ShieldCheck,
  BedDouble,
  CalendarDays,
  Wallet,
  Wifi,
  Utensils,
  Snowflake,
  Sofa,
  Bath,
  Bus,
  WashingMachine,
  Zap,
  Droplets,
  Car,
  Check,
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Maximize2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ActualCostCalculator } from "@/components/campus/cost-calculator/ActualCostCalculator";
import { PropertyCard } from "@/components/campus/property-card";
import { ReportDialog } from "@/components/campus/report-dialog";
import { ListingGridSkeleton } from "@/components/campus/skeletons";
import { NotFoundIllustration } from "@/components/campus/illustrations";
import { supabase } from "@/integrations/supabase/client";
import { imageUrl, propertiesOptions, propertyOptions } from "@/features/data";
import { useAccount } from "@/features/account";
import { useCompare } from "@/hooks/use-compare";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import { trackRecentlyViewed } from "@/lib/recently-viewed";
import { pageHead } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";

const PropertyMap = lazy(() => import("@/features/property-map"));

export const Route = createFileRoute("/properties/$id")({
  head: () =>
    pageHead(
      "Student stay details",
      `Photos, rent, deposit, amenities and availability for this ${BRAND_NAME} stay.`,
    ),
  component: Detail,
  loader: ({ context, params }) => context.queryClient.ensureQueryData(propertyOptions(params.id)),
});

const amenityIcons: Record<string, typeof Wifi> = {
  wifi: Wifi,
  internet: Wifi,
  food: Utensils,
  meals: Utensils,
  ac: Snowflake,
  air_conditioning: Snowflake,
  furnished: Sofa,
  attached_bathroom: Bath,
  attached_bath: Bath,
  bathroom: Bath,
  laundry: WashingMachine,
  washing_machine: WashingMachine,
  power_backup: Zap,
  water: Droplets,
  parking: Car,
  transport: Bus,
};

function amenityIcon(amenity: string) {
  const key = amenity.toLowerCase().replace(/[\s-]+/g, "_");
  return amenityIcons[key] ?? Check;
}

function Detail() {
  const { id } = Route.useParams();
  const { user } = useAccount();
  const compare = useCompare();
  const [urls, setUrls] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [lightbox, setLightbox] = useState<number | null>(null);
  // Bridge the server-prefetched loader data into the client cache so the
  // first hydration render matches the SSR HTML (avoids a loading flash).
  const loaderData = Route.useLoaderData();
  const q = useQuery({ ...propertyOptions(id), placeholderData: loaderData });
  const allProperties = useQuery({ ...propertiesOptions, enabled: Boolean(q.data) });

  useEffect(() => {
    if (q.data)
      Promise.all(q.data.property_images.map((image) => imageUrl(image.url))).then(setUrls);
  }, [q.data]);

  const p = q.data;

  useEffect(() => {
    if (!p) return;
    trackRecentlyViewed({
      id: p.id,
      name: p.name,
      rent: p.rent,
      location: p.location,
      type: p.type,
      image: urls[0] ?? "",
    });
  }, [p, urls]);

  const similar = useMemo(() => {
    if (!p) return [];
    return (allProperties.data ?? [])
      .filter((item) => item.id !== p.id)
      .sort((a, b) => Number(b.type === p.type) - Number(a.type === p.type))
      .slice(0, 3);
  }, [allProperties.data, p]);
  const similarIds = useMemo(() => similar.map((item) => item.id), [similar]);
  const similarCosts = usePropertiesCosts(similarIds);

  useEffect(() => {
    if (lightbox === null) return;
    function onKey(event: KeyboardEvent) {
      if (!urls.length) return;
      if (event.key === "ArrowRight") setLightbox((index) => ((index ?? 0) + 1) % urls.length);
      if (event.key === "ArrowLeft")
        setLightbox((index) => ((index ?? 0) - 1 + urls.length) % urls.length);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, urls.length]);

  if (q.isPending) return <div className="loading">Loading this stay...</div>;
  if (q.isError)
    return (
      <div className="container py-12 md:py-16">
        <div className="error-state">Unable to load this property right now.</div>
      </div>
    );

  if (!p)
    return (
      <div className="container py-12 md:py-16">
        <div className="empty-state mx-auto max-w-xl">
          <NotFoundIllustration className="empty-illustration text-foreground" />
          <h1 className="text-2xl font-bold">This room isn&apos;t available</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            It may have been filled or taken down. There are other rooms near NMITD.
          </p>
          <Button asChild className="mt-5">
            <Link to="/explore">Browse rooms</Link>
          </Button>
        </div>
      </div>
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

  async function report(reason: string) {
    if (!p) return;
    if (!user) {
      toast("Sign in to report a listing");
      return;
    }
    const { error } = await supabase.from("reports").insert({
      reporter_id: user.id,
      property_id: p.id,
      institution_id: p.institution_id,
      reason,
    });
    if (error) {
      toast.error(error.message);
      throw error;
    }
    toast.success("Thanks - moderators will review it.");
  }

  async function share() {
    if (!p) return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: p.name, text: `A student stay in ${p.location}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard");
    } catch {
      // The user dismissed the share sheet - no need to shout about it.
    }
  }

  function toggleCompare() {
    if (!p) return;
    const result = compare.toggle(p.id);
    if (result.full) toast("You can compare up to 3 stays at a time");
    else toast.success(result.added ? "Added to compare" : "Removed from compare");
  }

  const amenities = [
    ...p.amenities,
    ...(p.food ? ["food"] : []),
    ...(p.ac ? ["ac"] : []),
    ...(p.furnished ? ["furnished"] : []),
  ].filter((item, index, list) => list.indexOf(item) === index);

  const gallery = Array.from(new Set(urls.filter(Boolean)));

  return (
    <div className="container pb-12 md:pb-20 pt-6">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        <Link to="/">Home</Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <Link to="/explore">Rooms</Link>
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
        <span aria-current="page" className="truncate text-foreground">
          {p.name}
        </span>
      </nav>

      {/* Gallery */}
      {gallery.length ? (
        <div className="detail-gallery">
          {gallery.map((url, index) => (
            <button
              key={url}
              type="button"
              onClick={() => setLightbox(index)}
              aria-label={`Open photo ${index + 1} of ${gallery.length}`}
              className="relative"
            >
              <img
                src={url}
                alt={`${p.name} photo ${index + 1}`}
                loading={index === 0 ? "eager" : "lazy"}
                decoding="async"
                fetchPriority={index === 0 ? "high" : "auto"}
                onError={(event) => {
                  event.currentTarget.hidden = true;
                }}
              />
              {index === 0 ? (
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[11px] font-semibold text-white">
                  <Maximize2 className="h-3.5 w-3.5" />
                  {gallery.length} photos
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : (
        <div className="detail-gallery">
          <div className="gallery-placeholder">
            <House size={40} />
            <span className="mt-2 text-sm">Photos coming soon</span>
          </div>
        </div>
      )}

      <Dialog open={lightbox !== null} onOpenChange={(open) => setLightbox(open ? 0 : null)}>
        <DialogContent className="max-w-5xl border-border bg-background/95 p-3">
          <DialogTitle className="sr-only">{p.name} photo gallery</DialogTitle>
          <DialogDescription className="sr-only">
            Use arrow keys to move between photos.
          </DialogDescription>
          {lightbox !== null && gallery[lightbox] ? (
            <div className="relative">
              <img
                src={gallery[lightbox]}
                alt={`${p.name} photo ${lightbox + 1}`}
                className="max-h-[76vh] w-full rounded-lg object-contain"
              />
              {gallery.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setLightbox((index) => ((index ?? 0) - 1 + gallery.length) % gallery.length)
                    }
                    className="absolute left-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setLightbox((index) => ((index ?? 0) + 1) % gallery.length)}
                    className="absolute right-2 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75"
                  >
                    <ArrowRight className="h-5 w-5" />
                  </button>
                  <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs font-medium text-white">
                    {(lightbox ?? 0) + 1} / {gallery.length}
                  </span>
                </>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <div className="detail-columns">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{p.type}</Badge>
            <Badge variant="verified">
              <ShieldCheck className="h-3 w-3" />
              Verified listing
            </Badge>
            {p.available_beds > 0 ? <Badge variant="secondary">Beds available</Badge> : null}
          </div>
          <h1>{p.name}</h1>
          <p className="flex items-center gap-2 text-sm">
            <MapPin size={15} aria-hidden="true" />
            {p.location}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={share}>
              <Share2 className="h-4 w-4" />
              Share
            </Button>
            <Button
              variant={compare.has(p.id) ? "default" : "outline"}
              size="sm"
              onClick={toggleCompare}
              aria-pressed={compare.has(p.id)}
            >
              <Scale className="h-4 w-4" />
              {compare.has(p.id) ? "In comparison" : "Compare"}
            </Button>
            <ReportDialog onSubmit={report} />
          </div>

          <h2>About this room</h2>
          <p className="whitespace-pre-line text-[0.95rem] text-secondary-foreground">
            {p.description}
          </p>

          <h2>Amenities</h2>
          {amenities.length ? (
            <div className="amenity-grid">
              {amenities.map((amenity) => {
                const Icon = amenityIcon(amenity);
                return (
                  <div key={amenity} className="amenity-item">
                    <Icon size={16} aria-hidden="true" />
                    <span className="capitalize">{amenity.replace(/_/g, " ")}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No amenities listed yet — ask the owner what&apos;s included.
            </p>
          )}

          {p.rules ? (
            <>
              <h2>House rules</h2>
              <p className="whitespace-pre-line text-[0.95rem]">{p.rules}</p>
            </>
          ) : null}

          {p.latitude !== null && p.longitude !== null ? (
            <>
              <h2>Location</h2>
              <ClientOnly fallback={<div className="loading">Opening map...</div>}>
                <Suspense fallback={<div className="loading">Opening map...</div>}>
                  <div className="map-view">
                    <PropertyMap properties={[p]} />
                  </div>
                </Suspense>
              </ClientOnly>
            </>
          ) : null}

          <div className="mt-8 rounded-xl border border-border bg-[var(--surface-2)] p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--tint)] text-[var(--primary-strong)]">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <p className="text-sm text-muted-foreground">
                Listed by{" "}
                <span className="font-medium text-foreground">{p.owner || "the owner"}</span>. Visit
                in person and confirm the rent, deposit, and rules before paying anything.{" "}
                {BRAND_NAME} never asks for payment on the platform.
              </p>
            </div>
          </div>
        </div>

        {/* Sticky contact card */}
        <aside className="rent-panel">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Monthly rent
              </span>
              <p className="font-sans text-3xl font-bold tracking-[-0.01em] text-foreground">
                ₹{p.rent.toLocaleString("en-IN")}
                <span className="ml-1 text-sm font-normal text-muted-foreground">/mo</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--primary-strong)]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Reviewed listing
            </span>
          </div>
          <ul className="mt-4 grid gap-2.5 text-sm">
            <li className="flex items-center gap-2 text-muted-foreground">
              <Wallet className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Deposit ₹{p.deposit.toLocaleString("en-IN")}
            </li>
            <li className="flex items-center gap-2 text-muted-foreground">
              <BedDouble className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              {p.available_beds} {p.available_beds === 1 ? "bed" : "beds"} available
            </li>
            <li className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              {p.available_from
                ? `Available from ${new Date(p.available_from).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}`
                : "Ask the owner about move-in"}
            </li>
          </ul>

          {user ? (
            <>
              <label htmlFor="enquiry-message" className="field-label">
                Message the owner
              </label>
              <textarea
                id="enquiry-message"
                className="field"
                placeholder="Hi, is a bed available from next month? I'm a second-year student at..."
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={1000}
              />
              <Button onClick={enquire} disabled={!message.trim()} className="w-full">
                Send enquiry
              </Button>
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                Your contact details stay private until you choose to share them.
              </p>
            </>
          ) : (
            <Button asChild className="mt-4 w-full">
              <Link to="/auth">Sign in to enquire</Link>
            </Button>
          )}
        </aside>
      </div>

      <ActualCostCalculator property={p} />

      <section className="mt-16">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="eyebrow">More options</span>
            <h2 className="mt-2 text-2xl font-bold">Similar rooms nearby</h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary)]"
          >
            See all rooms
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
        {allProperties.isPending ? (
          <ListingGridSkeleton count={3} />
        ) : similar.length ? (
          <div className="property-grid">
            {similar.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                costs={similarCosts.data?.[property.id] ?? null}
                costsLoading={similarCosts.isPending}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No other approved stays yet — check back soon.
          </p>
        )}
      </section>
    </div>
  );
}
