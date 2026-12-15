import { useEffect, useMemo, useState, lazy, Suspense, type ReactNode } from "react";
import { createFileRoute, ClientOnly, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutGrid,
  Map as MapIcon,
  Rows3,
  SlidersHorizontal,
  X,
  Utensils,
  Snowflake,
  Sofa,
  MapPin,
  History,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { PropertyCard } from "@/components/campus/property-card";
import { SharedStays } from "@/features/shared-stays";
import { ListingGridSkeleton } from "@/components/campus/skeletons";
import { NoResultsIllustration } from "@/components/campus/illustrations";
import { filteredPropertiesOptions } from "@/features/data";
import { useCalculatorPreferences } from "@/hooks/use-calculator-preferences";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";
import { calculateActualCost, createFallbackPropertyCosts } from "@/lib/costCalculator";
import { formatINR } from "@/lib/costConfig";
import { pageHead, propertyTypes } from "@/lib/campus";
import { cn } from "@/lib/utils";
import { getAreaStats } from "@/lib/trust-stats";
import { areaStatsFor, scoreListing } from "@/lib/trust-score";

const PropertyMap = lazy(() => import("@/features/property-map"));

type Search = {
  q?: string;
  type?: string;
  maxRent?: number;
  food?: boolean;
  ac?: boolean;
  furnished?: boolean;
};

export const Route = createFileRoute("/explore")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const q =
      typeof s["q"] === "string" && s["q"]
        ? s["q"]
        : typeof s["location"] === "string" && s["location"]
          ? s["location"]
          : undefined;
    const type = typeof s["type"] === "string" && s["type"] ? s["type"] : undefined;
    const rawMaxRent =
      typeof s["maxRent"] === "number"
        ? s["maxRent"]
        : typeof s["budget"] === "string" && s["budget"]
          ? Number(s["budget"])
          : undefined;
    const maxRent =
      typeof rawMaxRent === "number" && Number.isFinite(rawMaxRent) && rawMaxRent > 0
        ? rawMaxRent
        : undefined;
    return {
      ...(q ? { q } : {}),
      ...(type ? { type } : {}),
      ...(maxRent !== undefined ? { maxRent } : {}),
      ...(s["food"] === true || s["food"] === "true" ? { food: true } : {}),
      ...(s["ac"] === true || s["ac"] === "true" ? { ac: true } : {}),
      ...(s["furnished"] === true || s["furnished"] === "true" ? { furnished: true } : {}),
    };
  },
  head: () =>
    pageHead(
      "Explore rooms near NMITD",
      "Browse student rooms and PGs near NMITD. Filter by budget, type, and amenities, then compare before you visit.",
    ),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(
      filteredPropertiesOptions({
        location: deps.q ?? "",
        type: deps.type ?? "",
        budget: deps.maxRent ? String(deps.maxRent) : "",
        food: Boolean(deps.food),
        ac: Boolean(deps.ac),
        furnished: Boolean(deps.furnished),
      }),
    ),
  component: Explore,
});

const MAX_RENT = 40000;
const MAX_TRUE = 40000;
const PAGE_SIZE = 9;
type SortOption = "newest" | "lowest_actual" | "lowest_rent";

function FilterChip({
  active,
  onClick,
  children,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
        active
          ? "border-[var(--primary)] bg-[var(--tint)] text-[var(--primary-strong)]"
          : "border-border bg-[var(--surface)] text-muted-foreground hover:border-[var(--primary)] hover:text-foreground",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function Explore() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [location, setLocation] = useState(search.q ?? "");
  const [type, setType] = useState(search.type ?? "");
  const [maxRent, setMaxRent] = useState<number>(
    search.maxRent && search.maxRent > 0 ? search.maxRent : MAX_RENT,
  );
  const [trueBudgetSlider, setTrueBudgetSlider] = useState<number>(MAX_TRUE);
  const [trueBudgetMax, setTrueBudgetMax] = useState<number>(MAX_TRUE);
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [food, setFood] = useState(Boolean(search.food));
  const [ac, setAc] = useState(Boolean(search.ac));
  const [furnished, setFurnished] = useState(Boolean(search.furnished));
  const [view, setView] = useState<"grid" | "list" | "map">("grid");
  const [shared, setShared] = useState(false);
  const [sharedCount, setSharedCount] = useState(0);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { preferences } = useCalculatorPreferences();
  const recentlyViewed = useRecentlyViewed();

  useEffect(() => {
    const t = setTimeout(() => setTrueBudgetMax(trueBudgetSlider), 180);
    return () => clearTimeout(t);
  }, [trueBudgetSlider]);

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate({
        to: "/explore",
        search: {
          ...(location.trim() ? { q: location.trim(), location: location.trim() } : {}),
          ...(type ? { type } : {}),
          ...(maxRent < MAX_RENT ? { maxRent, budget: String(maxRent) } : {}),
          ...(food ? { food: true } : {}),
          ...(ac ? { ac: true } : {}),
          ...(furnished ? { furnished: true } : {}),
        },
        replace: true,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [location, type, maxRent, food, ac, furnished, navigate]);

  const budgetParam = maxRent < MAX_RENT ? String(maxRent) : "";
  const loaderData = Route.useLoaderData();
  const query = useQuery({
    ...filteredPropertiesOptions({ location, type, budget: budgetParam, food, ac, furnished }),
    placeholderData: loaderData,
  });
  const rawProperties = useMemo(() => query.data ?? [], [query.data]);
  const costsQuery = usePropertiesCosts(
    useMemo(() => rawProperties.map((p) => p.id), [rawProperties]),
  );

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
      trueBudgetMax < MAX_TRUE
        ? enriched.filter((item) => item.actualMonthlyCost <= trueBudgetMax)
        : enriched;
    if (sortBy === "lowest_actual")
      return [...filtered].sort((a, b) => a.actualMonthlyCost - b.actualMonthlyCost);
    if (sortBy === "lowest_rent")
      return [...filtered].sort((a, b) => a.property.rent - b.property.rent);
    return filtered;
  }, [rawProperties, costsQuery.data, preferences, trueBudgetMax, sortBy]);

  const filterSignature = `${location}|${type}|${maxRent}|${food}|${ac}|${furnished}|${trueBudgetMax}`;
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filterSignature]);

  const areaStats = useMemo(() => getAreaStats(rawProperties), [rawProperties]);
  const trustById = useMemo(() => {
    const map: Record<string, ReturnType<typeof scoreListing>> = {};
    for (const item of properties) {
      map[item.property.id] = scoreListing(
        { ...item.property, photo_count: item.property.property_images?.length ?? 0 },
        { areaStats: areaStatsFor(item.property, areaStats), otherListings: rawProperties },
      );
    }
    return map;
  }, [properties, rawProperties, areaStats]);
  const shown = properties.slice(0, visibleCount);
  const activeFilters: { key: string; label: string; clear: () => void }[] = [];
  if (location.trim())
    activeFilters.push({ key: "q", label: location.trim(), clear: () => setLocation("") });
  if (type) activeFilters.push({ key: "type", label: type, clear: () => setType("") });
  if (maxRent < MAX_RENT)
    activeFilters.push({
      key: "rent",
      label: `Under ${formatINR(maxRent)}/mo`,
      clear: () => setMaxRent(MAX_RENT),
    });
  if (trueBudgetMax < MAX_TRUE)
    activeFilters.push({
      key: "true",
      label: `True cost <= ${formatINR(trueBudgetMax)}`,
      clear: () => {
        setTrueBudgetSlider(MAX_TRUE);
        setTrueBudgetMax(MAX_TRUE);
      },
    });
  if (food)
    activeFilters.push({ key: "food", label: "Food included", clear: () => setFood(false) });
  if (ac) activeFilters.push({ key: "ac", label: "AC", clear: () => setAc(false) });
  if (furnished)
    activeFilters.push({ key: "furnished", label: "Furnished", clear: () => setFurnished(false) });

  function clearAll() {
    setLocation("");
    setType("");
    setMaxRent(MAX_RENT);
    setTrueBudgetSlider(MAX_TRUE);
    setTrueBudgetMax(MAX_TRUE);
    setFood(false);
    setAc(false);
    setFurnished(false);
  }

  return (
    <div className="container pb-12 md:pb-20">
      <div className="page-intro">
        <span className="eyebrow">Rooms near NMITD</span>
        <h1>Find a place that fits.</h1>
        <p>Filter by area, budget, and the basics that matter. Then visit before you pay.</p>
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Result type">
        <Button
          role="tab"
          aria-selected={!shared}
          variant={!shared ? "default" : "outline"}
          onClick={() => setShared(false)}
          className="rounded-full"
        >
          All rooms
        </Button>
        <Button
          role="tab"
          aria-selected={shared}
          variant={shared ? "default" : "outline"}
          onClick={() => {
            setShared(true);
            setView("grid");
          }}
          className="rounded-full"
        >
          Student-shared rooms
        </Button>
      </div>

      {shared ? (
        <SharedStays location={location} budget={budgetParam} onCount={setSharedCount} />
      ) : (
        <div className="explore-layout">
          <aside className="explore-filters" aria-label="Filters">
            <div className="rounded-[16px] border border-border bg-[var(--surface)] p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <SlidersHorizontal className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
                  Filters
                </h2>
                {activeFilters.length ? (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="text-xs font-semibold text-[var(--primary-strong)] hover:underline"
                  >
                    Clear all
                  </button>
                ) : null}
              </div>

              <label className="field-label mt-0" htmlFor="explore-location">
                Area or landmark
              </label>
              <div className="relative">
                <MapPin
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  id="explore-location"
                  className="field pl-10"
                  placeholder="Shelar Nagar, Dombivli East"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  autoComplete="off"
                />
              </div>

              <span className="field-label">Room type</span>
              <div className="flex flex-wrap gap-1.5">
                <FilterChip active={!type} onClick={() => setType("")}>
                  Any
                </FilterChip>
                {propertyTypes.map((item) => (
                  <FilterChip key={item} active={type === item} onClick={() => setType(item)}>
                    {item}
                  </FilterChip>
                ))}
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="rent-slider" className="field-label m-0">
                    Max rent
                  </Label>
                  <span className="text-[12px] font-semibold text-[var(--primary-strong)]">
                    {maxRent >= MAX_RENT ? "Any" : `₹${formatINR(maxRent)}`}
                  </span>
                </div>
                <Slider
                  id="rent-slider"
                  aria-label="Maximum listed rent"
                  className="mt-2"
                  min={3000}
                  max={MAX_RENT}
                  step={500}
                  value={[maxRent]}
                  onValueChange={(v) => {
                    const n = v[0];
                    if (typeof n === "number") setMaxRent(n);
                  }}
                />
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="true-budget-slider" className="field-label m-0">
                    True monthly budget
                  </Label>
                  <span className="text-[12px] font-semibold text-[var(--primary-strong)]">
                    {trueBudgetSlider >= MAX_TRUE ? "Any" : `₹${formatINR(trueBudgetSlider)}`}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-muted-foreground">
                  Rent + food/utilities estimate.
                </p>
                <Slider
                  id="true-budget-slider"
                  aria-label="True monthly budget cap"
                  className="mt-2"
                  min={3000}
                  max={MAX_TRUE}
                  step={500}
                  value={[trueBudgetSlider]}
                  onValueChange={(v) => {
                    const n = v[0];
                    if (typeof n === "number") setTrueBudgetSlider(n);
                  }}
                />
              </div>

              <span className="field-label">Amenities</span>
              <div className="flex flex-wrap gap-1.5">
                <FilterChip
                  active={food}
                  onClick={() => setFood((v) => !v)}
                  icon={<Utensils className="h-3.5 w-3.5" />}
                >
                  Food
                </FilterChip>
                <FilterChip
                  active={ac}
                  onClick={() => setAc((v) => !v)}
                  icon={<Snowflake className="h-3.5 w-3.5" />}
                >
                  AC
                </FilterChip>
                <FilterChip
                  active={furnished}
                  onClick={() => setFurnished((v) => !v)}
                  icon={<Sofa className="h-3.5 w-3.5" />}
                >
                  Furnished
                </FilterChip>
              </div>

              <div className="mt-5">
                <Label htmlFor="sort-select" className="field-label m-0">
                  Sort by
                </Label>
                <select
                  id="sort-select"
                  className="field mt-1.5"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                >
                  <option value="newest">Newest first</option>
                  <option value="lowest_actual">Lowest true cost</option>
                  <option value="lowest_rent">Lowest rent</option>
                </select>
              </div>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">
                  <span className="font-bold text-foreground">{properties.length}</span>{" "}
                  {properties.length === 1 ? "room" : "rooms"} found
                </p>
                {activeFilters.length ? (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {activeFilters.map((filter) => (
                      <span
                        key={filter.key}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-[var(--tint)] px-2.5 py-1 text-[11px] font-semibold text-foreground"
                      >
                        {filter.label}
                        <button
                          type="button"
                          onClick={filter.clear}
                          aria-label={`Remove ${filter.label} filter`}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={clearAll}
                      className="text-[11px] font-semibold text-[var(--primary-strong)] hover:underline"
                    >
                      Clear all
                    </button>
                  </div>
                ) : null}
              </div>
              <div className="flex items-center gap-1 rounded-full border border-border bg-[var(--surface)] p-1">
                {[
                  { value: "grid", label: "Grid view", icon: LayoutGrid },
                  { value: "list", label: "List view", icon: Rows3 },
                  { value: "map", label: "Map view", icon: MapIcon },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-label={option.label}
                    aria-pressed={view === option.value}
                    onClick={() => setView(option.value as "grid" | "list" | "map")}
                    className={cn(
                      "grid h-8 w-8 place-items-center rounded-full transition-colors",
                      view === option.value
                        ? "bg-[var(--tint)] text-[var(--primary-strong)] ring-1 ring-[var(--border)]"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <option.icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            {query.isPending ? (
              <ListingGridSkeleton count={6} />
            ) : query.isError ? (
              <div className="error-state">
                Couldn't load rooms right now.{" "}
                <Button variant="link" onClick={() => query.refetch()}>
                  Try again
                </Button>
              </div>
            ) : view === "map" ? (
              <ClientOnly fallback={<div className="loading">Loading map...</div>}>
                <Suspense fallback={<div className="loading">Loading map...</div>}>
                  <PropertyMap properties={properties.map((item) => item.property)} />
                </Suspense>
              </ClientOnly>
            ) : properties.length ? (
              <>
                <div className={view === "grid" ? "property-grid" : "property-list"}>
                  {shown.map((item, index) => (
                    <PropertyCard
                      key={item.property.id}
                      property={item.property}
                      costs={item.costs}
                      costsLoading={costsQuery.isPending}
                      priority={index === 0}
                      trustScore={trustById[item.property.id]}
                    />
                  ))}
                </div>
                {visibleCount < properties.length ? (
                  <div className="mt-8 flex justify-center">
                    <Button
                      variant="outline"
                      size="lg"
                      onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    >
                      Show more rooms
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="empty-state">
                <NoResultsIllustration className="empty-illustration text-[var(--foreground)]" />
                <h3>No rooms match this search.</h3>
                <p>
                  Try a wider budget, a nearby area, or remove one filter. You can also list a place
                  if you have one.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  {activeFilters.length ? (
                    <Button variant="outline" onClick={clearAll}>
                      Clear filters
                    </Button>
                  ) : null}
                  <Button asChild>
                    <Link to="/auth">
                      <Sparkles className="h-4 w-4" />
                      List a room
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!shared && recentlyViewed.items.length ? (
        <section className="mt-16">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <History className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
              Recently viewed
            </h2>
            <button
              type="button"
              onClick={recentlyViewed.clear}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentlyViewed.items.slice(0, 4).map((item) => (
              <li key={item.id}>
                <Link
                  to="/properties/$id"
                  params={{ id: item.id }}
                  className="flex items-center gap-3 rounded-[14px] border border-border bg-[var(--surface)] p-3 hover:border-[var(--primary)]"
                >
                  <span className="h-14 w-16 shrink-0 overflow-hidden rounded-[10px] bg-[var(--secondary)]">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : null}
                  </span>
                  <span className="min-w-0">
                    <strong className="block truncate text-sm text-foreground">{item.name}</strong>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {item.location}
                    </span>
                    <span className="mt-0.5 block text-[12px] font-semibold text-[var(--primary-strong)]">
                      ₹{item.rent.toLocaleString("en-IN")}/mo
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {shared ? (
        <p className="mt-4 text-xs text-muted-foreground">{sharedCount} shared rooms available</p>
      ) : null}
    </div>
  );
}



