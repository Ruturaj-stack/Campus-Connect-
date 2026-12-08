import { Info, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import {
  calculateActualCost,
  createFallbackPropertyCosts,
  type PropertyCosts,
} from "@/lib/costCalculator";
import { formatINR } from "@/lib/costConfig";
import { useCalculatorPreferences } from "@/hooks/use-calculator-preferences";

interface CostBadgeProps {
  property: {
    id: string;
    rent: number;
    deposit: number;
    food?: boolean;
  };
  costs: PropertyCosts | null | undefined;
  loading?: boolean;
}

export function CostBadge({ property, costs, loading = false }: CostBadgeProps) {
  const { preferences } = useCalculatorPreferences();

  if (loading) {
    return <Skeleton className="h-7 w-full rounded-md my-2" aria-label="Loading actual cost" />;
  }

  const resolvedCosts = costs ?? createFallbackPropertyCosts(property);
  const result = calculateActualCost(resolvedCosts, preferences);
  const isIncomplete = !costs || Boolean(costs.isIncomplete);

  const topComponents = [...result.monthlyBreakdown]
    .filter((item) => item.amount > 0 || item.included)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4);

  return (
    <div className="my-2">
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="w-full flex items-center justify-between gap-2 rounded-md border border-border bg-secondary/70 hover:bg-secondary px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Actual monthly cost breakdown for rent ${formatINR(result.listedRent)}`}
          >
            <span className="truncate font-medium text-foreground">
              Rent {formatINR(result.listedRent)} {"->"} Actual{" "}
              <strong className="font-semibold text-primary">
                ~{formatINR(result.effectiveMonthlyCost)}/mo
              </strong>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 text-[11px] text-muted-foreground">
              {result.hiddenCostGap > 0 && (
                <span className="text-primary font-medium">+{result.hiddenCostGapPercent}%</span>
              )}
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-80 text-xs" align="start">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-sm text-foreground">Estimated monthly total</p>
                <p className="text-[11px] text-muted-foreground">
                  Based on {result.stayDurationMonths}-month stay & your defaults
                </p>
              </div>
              <Badge
                variant={result.hiddenCostGap > 0 ? "secondary" : "outline"}
                className="shrink-0"
              >
                <TrendingUp className="h-3 w-3 mr-1" aria-hidden="true" />
                {result.hiddenCostGap >= 0
                  ? `+${formatINR(result.hiddenCostGap)}`
                  : formatINR(result.hiddenCostGap)}
              </Badge>
            </div>

            {isIncomplete && (
              <p className="rounded bg-secondary px-2 py-1 text-[11px] text-muted-foreground">
                Owner hasn&apos;t added full cost details yet. Showing rent &amp; deposit baseline.
              </p>
            )}

            <div className="space-y-1.5 border-t pt-2">
              <p className="font-medium text-[11px] uppercase tracking-wide text-muted-foreground">
                Top monthly components
              </p>
              {topComponents.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-2">
                  <span className="text-foreground truncate">{item.label}</span>
                  <span className="font-medium text-foreground shrink-0">
                    {item.included ? "Included" : formatINR(item.amount)}
                  </span>
                </div>
              ))}
            </div>

            {result.lockedInDeposit > 0 && (
              <div className="flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                <span>Refundable deposit (locked-in)</span>
                <span className="font-medium text-foreground">
                  {formatINR(result.lockedInDeposit)}
                </span>
              </div>
            )}

            <p className="text-[10px] text-muted-foreground border-t pt-1.5">
              Estimates based on owner-provided data and your inputs.
            </p>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
