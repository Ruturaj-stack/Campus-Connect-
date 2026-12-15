import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Heart, MapPin, BedDouble, House, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CostBadge } from "@/components/campus/cost-calculator/CostBadge";
import { CardPhotoCarousel } from "@/components/campus/photo-gallery";
import { TrustBadge } from "@/components/campus/trust-badge";
import { usePropertyCosts } from "@/hooks/use-property-costs";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import type { PropertyCosts } from "@/lib/costCalculator";
import type { Row } from "@/lib/campus";
import type { TrustScore } from "@/lib/trust-score";

export function PropertyCard({
  property,
  costs,
  costsLoading,
  priority = false,
  className = "",
  trustScore,
}: {
  property: Row<"properties"> & { property_images: { url: string; position?: number }[] };
  costs?: PropertyCosts | null;
  costsLoading?: boolean;
  priority?: boolean;
  className?: string;
  trustScore?: TrustScore | undefined;
}) {
  const { user } = useAccount();
  const qc = useQueryClient();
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
      toast("Sign in to save this home");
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

  return (
    <article className={`property-card ${className}`.trim()}>
      <div className="property-photo">
        <CardPhotoCarousel paths={imagePaths} alt={property.name} fallback={<House size={40} />} priority={priority} />
        <span className="property-type">{property.type}</span>
        <Button
          variant="secondary"
          size="icon"
          aria-label={saved ? "Unsave home" : "Save home"}
          className="save-button"
          onClick={save}
        >
          <Heart fill={saved ? "currentColor" : "none"} />
        </Button>
      </div>
      <div className="property-meta">
        <span>
          <ShieldCheck size={14} />
          Approved listing
        </span>
        <span>
          <BedDouble size={14} />
          {property.available_beds} beds
        </span>
      </div>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to="/properties/$id" params={{ id: property.id }}>
            <h3>{property.name}</h3>
          </Link>
        </div>
        {trustScore ? <TrustBadge score={trustScore} compact className="mt-0.5 shrink-0" /> : null}
      </div>
      <p>
        <MapPin size={14} />
        {property.location}
      </p>
      <CostBadge property={property} costs={resolvedCosts} loading={resolvedLoading} />
      <div className="property-price">
        ₹{property.rent.toLocaleString("en-IN")}
        <span>/ month</span>
        <Link to="/properties/$id" params={{ id: property.id }}>
          View stay →
        </Link>
      </div>
    </article>
  );
}
