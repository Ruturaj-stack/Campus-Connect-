import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { normalizePropertyCosts, type PropertyCosts } from "@/lib/costCalculator";

function isMissingRelationError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    Boolean(error.message?.includes("property_costs"))
  );
}

export function usePropertyCosts(propertyId: string | undefined) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!propertyId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["property-costs", propertyId] });
        void qc.invalidateQueries({ queryKey: ["properties-costs"] });
      }, 150);
    };

    const channel = supabase
      .channel(`property-costs-${propertyId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "property_costs",
          filter: `property_id=eq.${propertyId}`,
        },
        refresh,
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [propertyId, qc]);

  return useQuery<PropertyCosts | null>({
    queryKey: ["property-costs", propertyId ?? ""],
    enabled: Boolean(propertyId),
    staleTime: 60_000,
    queryFn: async () => {
      if (!propertyId) return null;
      const { data, error } = await supabase
        .from("property_costs")
        .select("*")
        .eq("property_id", propertyId)
        .maybeSingle();

      if (error) {
        if (isMissingRelationError(error)) return null;
        throw error;
      }
      return data ? normalizePropertyCosts(data) : null;
    },
  });
}

export function usePropertiesCosts(ids: string[]) {
  const qc = useQueryClient();
  const sortedIds = useMemo(
    () => Array.from(new Set(ids.filter(Boolean))).sort(),
    [ids],
  );
  const idsKey = sortedIds.join(",");

  useEffect(() => {
    if (sortedIds.length === 0) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["properties-costs"] });
        for (const id of sortedIds) {
          void qc.invalidateQueries({ queryKey: ["property-costs", id] });
        }
      }, 200);
    };

    const channel = supabase
      .channel(`properties-costs-batch-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "property_costs" },
        (payload) => {
          const record = (payload.new || payload.old) as { property_id?: string } | undefined;
          if (!record?.property_id || sortedIds.includes(record.property_id)) {
            refresh();
          }
        },
      )
      .subscribe();

    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [idsKey, qc, sortedIds]);

  return useQuery<Record<string, PropertyCosts>>({
    queryKey: ["properties-costs", idsKey],
    enabled: sortedIds.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      if (sortedIds.length === 0) return {};
      const { data, error } = await supabase
        .from("property_costs")
        .select("*")
        .in("property_id", sortedIds);

      if (error) {
        if (isMissingRelationError(error)) return {};
        throw error;
      }

      const map: Record<string, PropertyCosts> = {};
      for (const row of data ?? []) {
        const normalized = normalizePropertyCosts(row);
        map[row.property_id] = normalized;
        qc.setQueryData(["property-costs", row.property_id], normalized);
      }
      return map;
    },
  });
}
