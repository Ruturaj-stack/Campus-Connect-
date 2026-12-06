import { useEffect, useMemo, useState, lazy, Suspense } from "react";
import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LayoutGrid, Map, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { PropertyCard } from "@/components/campus/property-card";
import { SharedStays } from "@/features/shared-stays";
import { Empty } from "@/components/campus/empty";
import { filteredPropertiesOptions } from "@/features/data";
import { useCalculatorPreferences } from "@/hooks/use-calculator-preferences";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import { calculateActualCost, createFallbackPropertyCosts } from "@/lib/costCalculator";
import { formatINR } from "@/lib/costConfig";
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
const MAX_TRUE_BUDGET_SLIDER = 40000;
type SortOption = "newest" | "lowest_actual" | "lowest_rent";

function Explore() {
  const search = Route.useSearch();
  const [location, setLocation] = useState(search.location ?? "");
  const [type, setType] = useState(search.type ?? "");
  const [budget, setBudget] = useState(search.budget ?? "");
  const [trueBudgetSlider, setTrueBudgetSlider] = useState<number>(MAX_TRUE_BUDGET_SLIDER);
  const [trueBudgetMax, setTrueBudgetMax] = useState<number>(MAX_TRUE_BUDGET_SLIDER);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [food, setFood] = useState(false);
  const [ac, setAc] = useState(false);
  const [furnished, setFurnished] = useState(false);
  const [map, setMap] = useState(false);
  const [shared, setShared] = useState(false);
  const [sharedCount, setSharedCount] = useState(0);
  const { preferences } = useCalculatorPreferences();

  useEffect(() => {
    const timer = setTimeout(() => {
      setTrueBudgetMax(trueBudgetSlider);
    }, 150);
    return () => clearTimeout(timer);
  }, [trueBudgetSlider]);

  const query = useQuery(
    filteredPropertiesOptions({ location, type, budget, food, ac, furnished }),
  );
  const rawProperties = useMemo(() => query.data ?? [], [query.data]);
  const propertyIds = useMemo(() => rawProperties.map((p) => p.id), [rawProperties]);
  const costsQuery = usePropertiesCosts(propertyIds);

  const properties = useMemo(() => {
    const costMap = costsQuery.data ?? {};
    const enriched = rawProperties.map((p) => {
      const propCosts = costMap[p.id] ?? createFallbackPropertyCosts(p);
      const result = calculateActualCost(propCosts, preferences);
      return {
        property: p,
        costs: costMap[p.id] ?? null,
        actualMonthlyCost: result.effectiveMonthlyCost,
      };
    });

    const filtered =
      trueBudgetMax < MAX_TRUE_BUDGET_SLIDER
        ? enriched.filter((item) => item.actualMonthlyCost <= trueBudgetMax)
        : enriched;

    if (sortBy === "lowest_actual") {
      return [...filtered].sort((a, b) => a.actualMonthlyCost - b.actualMonthlyCost);
    }
    if (sortBy === "lowest_rent") {
      return [...filtered].sort((a, b) => a.property.rent - b.property.rent);
    }
    return filtered;
  }, [rawProperties, costsQuery.data, preferences, trueBudgetMax, sortBy]);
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
        <select
          className="field"
          aria-label="Sort properties"
          disabled={shared}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
        >
          <option value="newest">Sort: Newest</option>
          <option value="lowest_actual">Sort: Lowest actual cost</option>
          <option value="lowest_rent">Sort: Lowest listed rent</option>
        </select>
        <Button
          disabled={shared}
          variant={map ? "default" : "outline"}
          onClick={() => setMap(!map)}
        >
          {map ? <LayoutGrid /> : <Map />}
          {map ? "List" : "Map"}
        </Button>
      </div>
      {!shared && (
        <div className="mb-5 rounded-md border border-border bg-card px-4 py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="true-budget-slider" className="text-xs font-semibold text-foreground">
              True monthly budget (incl. utilities, food &amp; commute)
            </Label>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-primary tabular-nums">
                {trueBudgetSlider >= MAX_TRUE_BUDGET_SLIDER
                  ? "Any budget"
                  : `Up to ${formatINR(trueBudgetSlider)}/mo`}
              </span>
              {trueBudgetSlider < MAX_TRUE_BUDGET_SLIDER && (
                <button
                  type="button"
                  className="text-[11px] text-muted-foreground underline hover:text-foreground"
                  onClick={() => {
                    setTrueBudgetSlider(MAX_TRUE_BUDGET_SLIDER);
                    setTrueBudgetMax(MAX_TRUE_BUDGET_SLIDER);
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>
          <Slider
            id="true-budget-slider"
            aria-label="True monthly budget cap"
            min={3000}
            max={MAX_TRUE_BUDGET_SLIDER}
            step={500}
            value={[trueBudgetSlider]}
            onValueChange={(vals) => {
              const next = vals[0];
              if (typeof next === "number") setTrueBudgetSlider(next);
            }}
          />
        </div>
      )}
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
          {shared ? sharedCount : properties.length} available stays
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
            <PropertyMap properties={properties.map((item) => item.property)} />
          </Suspense>
        </ClientOnly>
      ) : properties.length ? (
        <div className="property-grid">
          {properties.map((item) => (
            <PropertyCard
              key={item.property.id}
              property={item.property}
              costs={item.costs}
              costsLoading={costsQuery.isPending}
            />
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
