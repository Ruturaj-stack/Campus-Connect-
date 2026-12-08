import { Link, useLocation } from "@tanstack/react-router";
import { Scale, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCompare } from "@/hooks/use-compare";

export function CompareBar() {
  const { ids, clear } = useCompare();
  const location = useLocation();

  if (!ids.length || location.pathname === "/compare") return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <div className="flex w-full max-w-xl items-center gap-3 rounded-[16px] border border-border bg-surface px-4 py-3 shadow-[var(--shadow-card)]">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-border bg-[var(--surface-2)] text-[var(--primary-strong)]">
          <Scale className="h-4 w-4" aria-hidden="true" />
        </span>
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-semibold text-foreground">
            {ids.length} {ids.length === 1 ? "stay" : "stays"}
          </span>{" "}
          <span className="text-muted-foreground">ready to compare</span>
        </p>
        <Button variant="ghost" size="icon" aria-label="Clear compare list" onClick={clear}>
          <X className="h-4 w-4" />
        </Button>
        <Button asChild size="sm">
          <Link to="/compare">Compare</Link>
        </Button>
      </div>
    </div>
  );
}
