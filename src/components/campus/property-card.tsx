import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Heart,
  MapPin,
  BedDouble,
  House,
  ShieldCheck,
  Wifi,
  Utensils,
  Snowflake,
  Sofa,
  Bath,
  Bus,
  ArrowUpRight,
  Scale,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CostBadge } from "@/components/campus/cost-calculator/CostBadge";
import { CardPhotoCarousel } from "@/components/campus/photo-gallery";
import { usePropertyCosts } from "@/hooks/use-property-costs";
import { useCompare } from "@/hooks/use-compare";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import type { PropertyCosts } from "@/lib/costCalculator";
import type { Row } from "@/lib/campus";

const amenityIcons: Record<string, typeof Wifi> = {
  wifi: Wifi,
  food: Utensils,
  meals: Utensils,
  ac: Snowflake,
  furnished: Sofa,
  attached_bathroom: Bath,
  "attached bathroom": Bath,
};

function AmenityIcon({ amenity }: { amenity: string }) {
  const key = amenity.toLowerCase().replace(/_/g, " ");
  const Icon = amenityIcons[key] ?? amenityIcons[amenity.toLowerCase()] ?? Bus;
  return <Icon className="h-3.5 w-3.5" aria-hidden="true" />;
}
export function PropertyCard({
  property,
  costs,
  costsLoading,
  priority = false,
}: {
  property: Row<"properties"> & {
    property_images: { url: string; position?: number }[];
  };
  costs?: PropertyCosts | null;
  costsLoading?: boolean;
  priority?: boolean;
}) {
  const { user } = useAccount();
  const qc = useQueryClient();
  const compare = useCompare();
  const [saved, setSaved] = useState(false);
  const fallbackCostsQuery = usePropertyCosts(costs === undefined ? property.id : undefined);
  const resolvedCosts = costs === undefined ? fallbackCostsQuery.data : costs;
  const resolvedLoading =
    costs === undefined ? fallbackCostsQuery.isPending : Boolean(costsLoading);

  const imagePaths = useMemo(
    () =>
      [...property.property_images]
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((img) => img.url),
    [property.property_images],
  );

  useEffect(() => {
    setSaved(false);
    if (user)
      supabase
        .from("saved_properties")
        .select("property_id")
        .eq("user_id", user.id)
        .eq("property_id", property.id)
        .then(({ data }) => setSaved(Boolean(data?.length)));
  }, [property.id, user]);

  async function save() {
    if (!user) {
      toast("Sign in to save this home", { description: "Your saved stays sync across devices." });
      return;
    }
    const result = saved
      ? await supabase
          .from("saved_properties")
          .delete()
          .eq("user_id", user.id)
          .eq("property_id", property.id)
      : await supabase
          .from("saved_properties")
          .insert({ user_id: user.id, property_id: property.id });
    if (result.error) {
      toast.error(result.error.message);
      return;
    }
    setSaved(!saved);
    await qc.invalidateQueries({ queryKey: ["saved"] });
    await qc.invalidateQueries({ queryKey: ["stats"] });
    toast.success(saved ? "Removed from saved homes" : "Home saved");
  }

  function toggleCompare() {
    const result = compare.toggle(property.id);
    if (result.full) toast("You can compare up to 3 stays at a time");
    else toast.success(result.added ? "Added to compare" : "Removed from compare");
  }

  const amenities = Array.from(new Set(property.amenities)).slice(0, 3);
  return (
    <article className="property-card group">
      <div className="property-photo">
        <CardPhotoCarousel
          paths={imagePaths}
          alt={property.name}
          fallback={<House size={40} />}
          priority={priority}
        />
        <span className="property-type">{property.type}</span>
        <span className="absolute bottom-3 left-3 z-[2] inline-flex items-center gap-1 rounded-full border border-[rgba(255,255,255,0.35)] bg-[rgba(14,42,43,0.72)] px-2.5 py-1 text-[11px] font-semibold text-white">
          <ShieldCheck className="h-3.5 w-3.5 text-[#9BE3BF]" aria-hidden="true" />
          Verified
        </span>
        <div className="property-card-actions">
          <Button
            variant="secondary"
            size="icon"
            aria-label={saved ? "Remove from saved homes" : "Save this home"}
            aria-pressed={saved}
            className="save-button"
            onClick={save}
          >
            <Heart
              className={saved ? "h-4 w-4" : "h-4 w-4"}
              fill={saved ? "currentColor" : "none"}
            />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={compare.has(property.id) ? "Remove from compare" : "Add to compare"}
            aria-pressed={compare.has(property.id)}
            className="save-button"
            onClick={toggleCompare}
          >
            <Scale className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="property-body">
        <div className="property-meta">
          <span>
            <BedDouble size={13} aria-hidden="true" />
            {property.available_beds} {property.available_beds === 1 ? "bed" : "beds"} available
          </span>
          <span className="inline-flex items-center gap-1 font-sans text-[14px] font-bold text-foreground">
            ₹{property.rent.toLocaleString("en-IN")}
            <span className="font-sans text-[12px] font-normal text-muted-foreground">/mo</span>
          </span>
        </div>
        <Link
          to="/properties/$id"
          params={{ id: property.id }}
          className="focus-visible:outline-none"
        >
          <h3 className="transition-colors group-hover:text-[var(--primary-strong)]">
            {property.name}
          </h3>
        </Link>
        <p>
          <MapPin size={13} aria-hidden="true" />
          <span className="truncate">{property.location}</span>
        </p>
        {amenities.length ? (
          <ul className="flex flex-wrap gap-1.5 pt-1" aria-label="Amenities">
            {amenities.map((amenity) => (
              <li
                key={amenity}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2/60 px-1.5 py-1 text-[10px] font-medium capitalize text-muted-foreground"
              >
                <AmenityIcon amenity={amenity} />
                {amenity.replace(/_/g, " ")}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-2">
          <CostBadge property={property} costs={resolvedCosts} loading={resolvedLoading} />
        </div>
        <div className="property-price">
          <Link
            to="/properties/$id"
            params={{ id: property.id }}
            className="inline-flex items-center gap-1"
          >
            View stay
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
