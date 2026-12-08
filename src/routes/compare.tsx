import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries } from "@tanstack/react-query";
import { Check, Minus, Scale, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyIllustration } from "@/components/campus/illustrations";
import { PropertyCard } from "@/components/campus/property-card";
import { PageLoader } from "@/components/campus/skeletons";
import { propertyOptions } from "@/features/data";
import { useCompare } from "@/hooks/use-compare";
import { usePropertiesCosts } from "@/hooks/use-property-costs";
import { useCalculatorPreferences } from "@/hooks/use-calculator-preferences";
import { calculateActualCost } from "@/lib/costCalculator";
import { pageHead } from "@/lib/campus";
import type { Row } from "@/lib/campus";

export const Route = createFileRoute("/compare")({
  head: () =>
    pageHead(
      "Compare student stays",
      "Compare rent, deposit, amenities and distance side by side before choosing your next student home.",
    ),
  component: Compare,
});

type Property = (Row<"properties"> & { property_images: { url: string }[]; owner?: string }) | null;

function yesNo(value: boolean) {
  return value ? (
    <span className="inline-flex items-center gap-1 text-success">
      <Check className="h-3.5 w-3.5" aria-hidden="true" /> Yes
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <Minus className="h-3.5 w-3.5" aria-hidden="true" /> No
    </span>
  );
}

function Compare() {
  const { ids, remove, clear } = useCompare();
  const queries = useQueries({
    queries: ids.map((id) => propertyOptions(id)),
  });
  const properties = queries.map((query) => (query.data ?? null) as Property);
  const costsQuery = usePropertiesCosts(ids);
  const { preferences } = useCalculatorPreferences();
  const loading = queries.some((query) => query.isPending);
  const valid = properties.filter((property): property is NonNullable<Property> =>
    Boolean(property),
  );

  if (!ids.length) {
    return (
      <div className="container py-20">
        <div className="empty-state mx-auto max-w-xl">
          <EmptyIllustration className="empty-illustration text-foreground" />
          <h1 className="mt-2 text-2xl font-bold">Nothing to compare yet</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            Add up to three stays from the explore page and see what really fits your budget,
            routine and campus.
          </p>
          <Button asChild className="mt-5">
            <Link to="/explore">
              <Scale className="h-4 w-4" />
              Browse stays
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return <PageLoader label="Lining up your shortlist…" />;
  }

  if (!valid.length) {
    return (
      <div className="container py-20">
        <div className="empty-state mx-auto max-w-xl">
          <EmptyIllustration className="empty-illustration text-foreground" />
          <h1 className="mt-2 text-2xl font-bold">These stays are no longer available</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            Listings can be approved, updated or removed at any time. Start a fresh shortlist.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/explore">Browse stays</Link>
            </Button>
            <Button variant="outline" onClick={clear}>
              Clear shortlist
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const rows: { label: string; render: (property: NonNullable<Property>) => ReactNode }[] = [
    {
      label: "Monthly rent",
      render: (property) => (
        <span className="font-sans text-lg font-semibold text-foreground">
          ₹{property.rent.toLocaleString("en-IN")}
        </span>
      ),
    },
    {
      label: "Deposit",
      render: (property) => `₹${property.deposit.toLocaleString("en-IN")}`,
    },
    { label: "Type", render: (property) => property.type },
    { label: "Location", render: (property) => property.location },
    { label: "Beds available", render: (property) => property.available_beds },
    { label: "Food included", render: (property) => yesNo(property.food) },
    { label: "Air conditioning", render: (property) => yesNo(property.ac) },
    { label: "Furnished", render: (property) => yesNo(property.furnished) },
    {
      label: "Amenities",
      render: (property) =>
        property.amenities.length ? (
          <span className="flex flex-wrap gap-1">
            {property.amenities.map((amenity) => (
              <span
                key={amenity}
                className="rounded-md border border-border bg-surface-2/60 px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground"
              >
                {amenity.replace(/_/g, " ")}
              </span>
            ))}
          </span>
        ) : (
          <span className="text-muted-foreground">Not specified</span>
        ),
    },
    {
      label: "Available from",
      render: (property) =>
        property.available_from
          ? new Date(property.available_from).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })
          : "Ask the owner",
    },
    {
      label: "True monthly cost",
      render: (property) => {
        const costs = costsQuery.data?.[property.id];
        if (!costs) return <span className="text-muted-foreground">Calculating…</span>;
        const result = calculateActualCost(costs, preferences);
        return (
          <span className="font-bold text-[var(--primary-strong)]">
            ≈ ₹{Math.round(result.effectiveMonthlyCost).toLocaleString("en-IN")}
          </span>
        );
      },
    },
  ];

  return (
    <div className="container py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
        <div>
          <span className="eyebrow">Side by side</span>
          <h1 className="mt-3 text-3xl font-bold tracking-[-0.01em] sm:text-4xl">
            Your shortlist, compared
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            A calm look at what each stay really costs and includes — up to three at a time.
          </p>
        </div>
        <Button variant="outline" onClick={clear}>
          Clear all
        </Button>
      </div>

      <div className="overflow-x-auto rounded-[16px] border border-border bg-surface">
        <table className="w-full min-w-[42rem] border-collapse text-sm">
          <thead>
            <tr>
              <th
                scope="col"
                className="w-40 p-4 text-left align-bottom text-xs uppercase tracking-wider text-muted-foreground"
              >
                Compare
              </th>
              {valid.map((property) => (
                <th key={property.id} scope="col" className="min-w-[15rem] p-4 text-left align-top">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to="/properties/$id"
                      params={{ id: property.id }}
                      className="font-sans text-base font-semibold text-foreground hover:text-[var(--primary-strong)]"
                    >
                      {property.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(property.id)}
                      aria-label={`Remove ${property.name} from comparison`}
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-border">
                <th
                  scope="row"
                  className="p-4 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground"
                >
                  {row.label}
                </th>
                {valid.map((property) => (
                  <td key={property.id} className="p-4 align-top text-foreground">
                    {row.render(property)}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-border">
              <th scope="row" className="p-4" />
              {valid.map((property) => (
                <td key={property.id} className="p-4">
                  <Button asChild size="sm" className="w-full">
                    <Link to="/properties/$id" params={{ id: property.id }}>
                      View stay
                    </Link>
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {valid.length < 3 ? (
        <div className="mt-10">
          <p className="mb-4 text-sm text-muted-foreground">
            Add one more stay to compare — you can shortlist up to three.
          </p>
          <div className="property-grid">
            {valid.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                costs={costsQuery.data?.[property.id] ?? null}
                costsLoading={costsQuery.isPending}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
