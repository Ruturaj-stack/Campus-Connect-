import { useState, lazy, Suspense } from "react";
import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LayoutGrid, Map, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PropertyCard } from "@/components/campus/property-card";
import { SharedStays } from "@/features/shared-stays";
import { Empty } from "@/components/campus/empty";
import { filteredPropertiesOptions } from "@/features/data";
import { pageHead, propertyTypes } from "@/lib/campus";
const PropertyMap = lazy(() => import("@/features/property-map"));
type Search = { location?: string; type?: string; budget?: string };
export const Route = createFileRoute("/explore")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s["location"] === "string" ? { location: s["location"] } : {}),
    ...(typeof s["type"] === "string" ? { type: s["type"] } : {}),
    ...(typeof s["budget"] === "string" ? { budget: s["budget"] } : {}),
  }),
  head: () =>
    pageHead(
      "Explore student stays",
      "Discover approved student accommodation near your campus. Filter PGs, flats and shared rooms by location, rent and amenities.",
    ),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(filteredPropertiesOptions(deps)),
  component: Explore,
});
function Explore() {
  const search = Route.useSearch();
  const [location, setLocation] = useState(search.location ?? "");
  const [type, setType] = useState(search.type ?? "");
  const [budget, setBudget] = useState(search.budget ?? "");
  const [food, setFood] = useState(false);
  const [ac, setAc] = useState(false);
  const [furnished, setFurnished] = useState(false);
  const [map, setMap] = useState(false);
  const [shared, setShared] = useState(false);
  const [sharedCount, setSharedCount] = useState(0);
  const query = useQuery(
    filteredPropertiesOptions({ location, type, budget, food, ac, furnished }),
  );
  const properties = query.data;
  return (
    <main className="container pb-16">
      <div className="page-intro reveal">
        <span className="eyebrow">FIND YOUR EVERYDAY COMFORT</span>
        <h1>A space for your next chapter.</h1>
        <p>Student-friendly stays. Your budget. Your neighborhood.</p>
      </div>
      <div className="category-tabs">
        <Button variant={!shared ? "default" : "outline"} onClick={() => setShared(false)}>
          Accommodation
        </Button>
        <Button
          variant={shared ? "default" : "outline"}
          onClick={() => {
            setShared(true);
            setMap(false);
          }}
        >
          Student-shared rooms
        </Button>
      </div>
      <div className="filter-bar">
        <SlidersHorizontal size={18} />
        <input
          className="field"
          aria-label="Search location"
          placeholder="Area, city or property"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        />
        <select
          className="field"
          aria-label="Property type"
          disabled={shared}
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">All accommodation</option>
          {propertyTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <input
          className="field"
          aria-label="Maximum monthly rent"
          type="number"
          min={0}
          placeholder="Max rent ₹"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
        />
        <Button
          disabled={shared}
          variant={map ? "default" : "outline"}
          onClick={() => setMap(!map)}
        >
          {map ? <LayoutGrid /> : <Map />}
          {map ? "List" : "Map"}
        </Button>
      </div>
      <div className="flex flex-wrap gap-5 mb-7">
        <label className="check-row m-0">
          <input
            disabled={shared}
            type="checkbox"
            checked={food}
            onChange={(e) => setFood(e.target.checked)}
          />
          Food included
        </label>
        <label className="check-row m-0">
          <input
            disabled={shared}
            type="checkbox"
            checked={ac}
            onChange={(e) => setAc(e.target.checked)}
          />
          Air conditioning
        </label>
        <label className="check-row m-0">
          <input
            type="checkbox"
            disabled={shared}
            checked={furnished}
            onChange={(e) => setFurnished(e.target.checked)}
          />
          Furnished
        </label>
        <span className="ml-auto text-xs text-muted-foreground">
          {shared ? sharedCount : (properties?.length ?? 0)} available stays
        </span>
      </div>
      {shared ? (
        <SharedStays location={location} budget={budget} onCount={setSharedCount} />
      ) : query.isPending ? (
        <div className="loading">Finding available stays…</div>
      ) : query.isError ? (
        <div className="error-state">
          Unable to load accommodation.
          <Button variant="link" onClick={() => query.refetch()}>
            Try again
          </Button>
        </div>
      ) : map ? (
        <ClientOnly fallback={<div className="loading">Opening map…</div>}>
          <Suspense fallback={<div className="loading">Opening map…</div>}>
            <PropertyMap properties={properties ?? []} />
          </Suspense>
        </ClientOnly>
      ) : properties?.length ? (
        <div className="property-grid">
          {properties.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      ) : (
        <Empty
          title="A good place is worth the wait"
          description="No approved stays match your search yet. Try a different area or budget, or help our new community grow."
          action="List a student-friendly stay"
          to="/auth"
        />
      )}
    </main>
  );
}
