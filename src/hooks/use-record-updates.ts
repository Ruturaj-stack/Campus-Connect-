import { useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Call with stable scalar scopes; reconnects refetch data missed while disconnected.
export function useRecordUpdates(
  table: "messages" | "notifications" | "roommate_requests",
  filter: string,
  key: QueryKey,
  enabled = true,
) {
  const qc = useQueryClient();
  const keyString = JSON.stringify(key);
  useEffect(() => {
    if (!enabled || !filter) return;
    const queryKey: QueryKey = JSON.parse(keyString);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let subscribed = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void qc.invalidateQueries({ queryKey }), 150);
    };
    const channel = supabase
      .channel(`${table}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table, filter }, refresh);
    if (table !== "messages")
      channel.on("postgres_changes", { event: "UPDATE", schema: "public", table, filter }, refresh);
    channel.subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      const state = qc.getQueryState(queryKey);
      if (
        subscribed ||
        (state?.fetchStatus !== "fetching" && Date.now() - (state?.dataUpdatedAt ?? 0) > 10000)
      )
        refresh();
      subscribed = true;
    });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [table, filter, keyString, enabled, qc]);
}
