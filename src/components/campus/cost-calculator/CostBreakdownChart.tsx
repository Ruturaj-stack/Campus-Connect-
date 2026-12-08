import { useMemo } from "react";
import { Cell, Pie, PieChart } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { CostBreakdownItem } from "@/lib/costCalculator";
import { formatINR } from "@/lib/costConfig";

const SLICE_COLORS = [
  "oklch(0.38 0.08 169)",
  "oklch(0.62 0.14 145)",
  "oklch(0.72 0.13 85)",
  "oklch(0.58 0.15 45)",
  "oklch(0.55 0.12 240)",
  "oklch(0.65 0.05 160)",
];

interface CostBreakdownChartProps {
  breakdown: CostBreakdownItem[];
  monthlyTotal: number;
}

export function CostBreakdownChart({ breakdown, monthlyTotal }: CostBreakdownChartProps) {
  const { slices, config } = useMemo(() => {
    const nonZero = breakdown.filter((i) => i.amount > 0).sort((a, b) => b.amount - a.amount);
    const primary = nonZero.slice(0, 5);
    const rest = nonZero.slice(5);
    const otherTotal = rest.reduce((s, i) => s + i.amount, 0);

    const combined =
      otherTotal > 0
        ? [
            ...primary,
            {
              key: "other",
              label: "Other monthly",
              amount: otherTotal,
              note: "",
              included: false,
              estimated: false,
            },
          ]
        : primary;

    const chartSlices = combined.map((item, index) => ({
      key: item.key,
      name: item.label,
      value: item.amount,
      fill: SLICE_COLORS[index % SLICE_COLORS.length] ?? "oklch(0.45 0.08 169)",
    }));

    const chartConfig: ChartConfig = {};
    for (const s of chartSlices) {
      chartConfig[s.key] = { label: s.name, color: s.fill };
    }
    return { slices: chartSlices, config: chartConfig };
  }, [breakdown]);

  if (slices.length === 0 || monthlyTotal <= 0) {
    return (
      <div className="rounded-lg border border-border bg-secondary/40 p-6 text-center text-xs text-muted-foreground">
        No recurring monthly costs to chart yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <ChartContainer config={config} className="mx-auto aspect-square max-h-[220px] w-full">
        <PieChart>
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                hideLabel
                formatter={(value, name) => (
                  <div className="flex w-full items-center justify-between gap-3">
                    <span className="text-muted-foreground">{String(name)}</span>
                    <span className="font-semibold text-foreground">
                      {formatINR(Number(value))}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            innerRadius={52}
            outerRadius={84}
            paddingAngle={2}
            strokeWidth={1}
          >
            {slices.map((entry) => (
              <Cell key={entry.key} fill={entry.fill} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>

      <ul className="space-y-1.5 text-xs" aria-label="Monthly cost distribution">
        {slices.map((slice) => {
          const pct = monthlyTotal > 0 ? Math.round((slice.value / monthlyTotal) * 100) : 0;
          return (
            <li key={slice.key} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.fill }}
                  aria-hidden="true"
                />
                <span className="truncate text-foreground">{slice.name}</span>
              </span>
              <span className="shrink-0 text-muted-foreground tabular-nums">
                {formatINR(slice.value)} ({pct}%)
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
