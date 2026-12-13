import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Copy, Flag, Lock, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/features/account";
import { useCostCalculator } from "@/hooks/use-cost-calculator";
import { usePropertiesCosts, usePropertyCosts } from "@/hooks/use-property-costs";
import { calculateActualCost, createFallbackPropertyCosts } from "@/lib/costCalculator";
import { formatINR } from "@/lib/costConfig";
import { errorMessage } from "@/lib/campus";
import { BRAND_NAME } from "@/lib/brand";
import { CalculatorControls } from "./CalculatorControls";
import { CostBreakdownChart } from "./CostBreakdownChart";
import { CostLineItem } from "./CostLineItem";

interface ActualCostCalculatorProps {
  property: {
    id: string;
    name: string;
    rent: number;
    deposit: number;
    food: boolean;
    institution_id: string | null;
  };
}

export function ActualCostCalculator({ property }: ActualCostCalculatorProps) {
  const { user } = useAccount();
  const [copied, setCopied] = useState(false);
  const [flagging, setFlagging] = useState(false);
  const [flagged, setFlagged] = useState(false);

  const costsQuery = usePropertyCosts(property.id);
  const { costs, inputs, updateInput, reset, result } = useCostCalculator(
    costsQuery.data,
    property,
  );

  // Saved/shortlisted properties for side-by-side comparison
  const savedQuery = useQuery({
    queryKey: ["saved-comparison", user?.id ?? ""],
    enabled: Boolean(user?.id),
    staleTime: 60_000,
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("saved_properties")
        .select("properties(id, name, location, rent, deposit, food)")
        .eq("user_id", user.id)
        .limit(6);
      if (error) throw error;
      return (data ?? [])
        .map((row) => row.properties)
        .filter((p): p is NonNullable<typeof p> => p !== null && p.id !== property.id);
    },
  });

  const savedIds = useMemo(() => (savedQuery.data ?? []).map((p) => p.id), [savedQuery.data]);
  const savedCostsQuery = usePropertiesCosts(savedIds);

  const comparisons = useMemo(() => {
    const list = savedQuery.data ?? [];
    const costMap = savedCostsQuery.data ?? {};
    return list.map((savedProp) => {
      const propCosts = costMap[savedProp.id] ?? createFallbackPropertyCosts(savedProp);
      const propResult = calculateActualCost(propCosts, inputs);
      return {
        property: savedProp,
        result: propResult,
        isIncomplete: !costMap[savedProp.id],
      };
    });
  }, [savedQuery.data, savedCostsQuery.data, inputs]);

  async function handleCopySummary() {
    if (!result) return;
    const lines = [
      `${BRAND_NAME} Actual Cost Estimate — ${property.name}`,
      `Listed Rent: ${formatINR(result.listedRent)}/mo`,
      `Effective Monthly Cost (${result.stayDurationMonths} mo): ${formatINR(result.effectiveMonthlyCost)}/mo`,
      `Hidden Cost Gap: ${result.hiddenCostGap >= 0 ? "+" : ""}${formatINR(result.hiddenCostGap)}/mo (${result.hiddenCostGapPercent}%)`,
      `Total for ${result.stayDurationMonths} months: ${formatINR(result.totalForStay)}`,
      ...(result.lockedInDeposit > 0
        ? [`Refundable Deposit (locked-in): ${formatINR(result.lockedInDeposit)}`]
        : []),
      "",
      "Monthly breakdown:",
      ...result.monthlyBreakdown.map(
        (i) => `- ${i.label}: ${i.included ? "Included" : formatINR(i.amount)}`,
      ),
      "",
      "Estimates based on owner-provided data and your inputs.",
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      toast.success("Cost summary copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Unable to copy summary");
    }
  }

  async function handleFlagMissing() {
    if (!user) {
      toast("Sign in to flag missing cost details");
      return;
    }
    setFlagging(true);
    try {
      const { error } = await supabase.from("reports").insert({
        reporter_id: user.id,
        property_id: property.id,
        institution_id: property.institution_id,
        reason:
          "Missing or incomplete actual cost breakdown (utilities, deposit terms, or extra charges).",
      });
      if (error) throw error;
      setFlagged(true);
      toast.success("Flagged for review — thank you for helping keep listings transparent.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not flag missing cost details."));
    } finally {
      setFlagging(false);
    }
  }

  if (costsQuery.isPending) {
    return (
      <section className="my-10 space-y-4" aria-label="Actual Cost Calculator loading">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="h-96 lg:col-span-5 rounded-xl" />
          <Skeleton className="h-96 lg:col-span-7 rounded-xl" />
        </div>
      </section>
    );
  }

  if (costsQuery.isError) {
    return (
      <section className="my-10">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Couldn&apos;t load cost breakdown</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>Unable to fetch owner cost details right now.</span>
            <Button size="sm" variant="outline" onClick={() => costsQuery.refetch()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </section>
    );
  }

  if (!costs || !result) return null;

  const isIncomplete = !costsQuery.data || Boolean(costs.isIncomplete);

  return (
    <section
      id="actual-cost-calculator"
      className="my-12 border-t border-border pt-8 space-y-6"
      aria-labelledby="calculator-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="eyebrow">TRANSPARENT LIVING COSTS</span>
          <h2 id="calculator-heading" className="text-2xl sm:text-3xl font-medium mt-1">
            Actual Cost Calculator
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            See your true monthly and total stay cost beyond the listed rent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset defaults
          </Button>
          <Button type="button" variant="default" size="sm" onClick={handleCopySummary}>
            {copied ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy summary"}
          </Button>
        </div>
      </div>

      {isIncomplete && (
        <Alert className="bg-secondary/60 border-border">
          <AlertTriangle className="h-4 w-4 text-[var(--primary-strong)]" />
          <AlertTitle>Owner hasn&apos;t added full cost details</AlertTitle>
          <AlertDescription className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-1">
            <span className="text-xs text-muted-foreground">
              Showing available rent ({formatINR(property.rent)}/mo) and deposit (
              {formatINR(property.deposit)}) info. Electricity, Wi-Fi, food, and extra fees are not
              yet itemized.
            </span>
            {user ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={flagging || flagged}
                onClick={handleFlagMissing}
                className="shrink-0"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                {flagged ? "Flagged" : flagging ? "Flagging…" : "Flag missing details"}
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline" className="shrink-0">
                <Link to="/auth">Sign in to flag</Link>
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-5">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Your stay &amp; lifestyle inputs</CardTitle>
            <CardDescription className="text-xs">
              Saved automatically to personalize all listings across {BRAND_NAME}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CalculatorControls costs={costs} inputs={inputs} onChange={updateInput} />
          </CardContent>
        </Card>

        <div className="lg:col-span-7 space-y-6" aria-live="polite">
          <Card className="border-primary/25 bg-card">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardDescription className="text-xs uppercase tracking-wider font-semibold text-[var(--primary-strong)]">
                  True cost summary ({result.stayDurationMonths}-month stay)
                </CardDescription>
                <div className="flex flex-wrap gap-1.5">
                  {result.lowConfidence && (
                    <Badge variant="outline" className="text-[11px]">
                      <Sparkles className="h-3 w-3 mr-1" aria-hidden="true" />
                      Includes estimates
                    </Badge>
                  )}
                  <Badge variant={result.hiddenCostGap > 0 ? "secondary" : "outline"}>
                    {result.hiddenCostGap >= 0
                      ? `+${formatINR(result.hiddenCostGap)}/mo hidden gap (+${result.hiddenCostGapPercent}%)`
                      : `${formatINR(result.hiddenCostGap)}/mo vs rent`}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3">
                <div>
                  <p className="text-xs text-muted-foreground">Effective monthly cost</p>
                  <p className="text-3xl font-bold tracking-tight text-foreground tabular-nums">
                    {formatINR(result.effectiveMonthlyCost)}
                    <span className="text-sm font-normal text-muted-foreground"> / mo</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    vs {formatINR(result.listedRent)} listed rent
                  </p>
                </div>

                <div className="sm:border-l sm:pl-4 border-border">
                  <p className="text-xs text-muted-foreground">
                    Total for {result.stayDurationMonths}{" "}
                    {result.stayDurationMonths === 1 ? "month" : "months"}
                  </p>
                  <p className="text-2xl font-semibold text-foreground tabular-nums">
                    {formatINR(result.totalForStay)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatINR(result.monthlyTotal)}/mo recurring + {formatINR(result.oneTimeTotal)}{" "}
                    one-time
                  </p>
                </div>
              </div>

              {result.lockedInDeposit > 0 && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-md bg-secondary/70 px-3 py-2 text-xs">
                  <span className="flex items-center gap-2 text-foreground">
                    <Lock
                      className="h-3.5 w-3.5 text-[var(--primary-strong)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      <strong>{formatINR(result.lockedInDeposit)}</strong> refundable deposit
                      (locked-in money, returned at move-out)
                    </span>
                  </span>
                </div>
              )}

              {result.lowConfidenceReasons.length > 0 && (
                <p className="text-[11px] text-muted-foreground mt-3">
                  Note: {result.lowConfidenceReasons.join(" · ")}.
                </p>
              )}
            </CardHeader>

            <CardContent className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">
              <div className="md:col-span-5">
                <CostBreakdownChart
                  breakdown={result.monthlyBreakdown}
                  monthlyTotal={result.monthlyTotal}
                />
              </div>

              <div className="md:col-span-7 space-y-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                    Monthly recurring breakdown
                  </h3>
                  <div className="divide-y divide-border">
                    {result.monthlyBreakdown.map((item) => (
                      <CostLineItem
                        key={item.key}
                        label={item.label}
                        amount={item.amount}
                        note={item.note}
                        included={item.included}
                        estimated={item.estimated}
                      />
                    ))}
                  </div>
                </div>

                {result.oneTimeCosts.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                      One-time &amp; move-in costs
                    </h3>
                    <div className="divide-y divide-border">
                      {result.oneTimeCosts.map((item) => (
                        <CostLineItem
                          key={item.key}
                          label={item.label}
                          amount={item.amount}
                          note={item.note}
                          muted={!item.countedInTotal}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Compare with your saved stays</CardTitle>
              <CardDescription className="text-xs">
                Side-by-side actual monthly cost using your current preferences.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!user ? (
                <p className="text-xs text-muted-foreground">
                  <Link
                    to="/auth"
                    className="text-[var(--primary-strong)] underline underline-offset-4"
                  >
                    Sign in
                  </Link>{" "}
                  and save properties to compare their real monthly costs here.
                </p>
              ) : savedQuery.isPending || savedCostsQuery.isPending ? (
                <Skeleton className="h-24 w-full" />
              ) : comparisons.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  You haven&apos;t saved other stays yet. Tap the heart icon on listings in{" "}
                  <Link
                    to="/explore"
                    className="text-[var(--primary-strong)] underline underline-offset-4"
                  >
                    Explore stays
                  </Link>{" "}
                  to compare them here.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Property</TableHead>
                      <TableHead className="text-right">Listed rent</TableHead>
                      <TableHead className="text-right">Actual / mo</TableHead>
                      <TableHead className="text-right">Difference</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow className="bg-secondary/40 font-medium">
                      <TableCell className="text-xs">
                        {property.name}{" "}
                        <Badge variant="secondary" className="ml-1 text-[10px]">
                          Current
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {formatINR(result.listedRent)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {formatINR(result.effectiveMonthlyCost)}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">—</TableCell>
                    </TableRow>
                    {comparisons.map(({ property: other, result: otherRes, isIncomplete: inc }) => {
                      const diff = otherRes.effectiveMonthlyCost - result.effectiveMonthlyCost;
                      return (
                        <TableRow key={other.id}>
                          <TableCell className="text-xs">
                            <Link
                              to="/properties/$id"
                              params={{ id: other.id }}
                              className="text-[var(--primary-strong)] hover:underline font-medium"
                            >
                              {other.name}
                            </Link>
                            {inc && (
                              <span className="block text-[10px] text-muted-foreground">
                                Baseline only
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {formatINR(otherRes.listedRent)}
                          </TableCell>
                          <TableCell className="text-right text-xs font-semibold tabular-nums">
                            {formatINR(otherRes.effectiveMonthlyCost)}
                          </TableCell>
                          <TableCell className="text-right text-xs tabular-nums">
                            {diff === 0
                              ? "Same"
                              : diff > 0
                                ? `+${formatINR(diff)}`
                                : formatINR(diff)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">
            Estimates based on owner-provided data and your inputs.
          </p>
        </div>
      </div>
    </section>
  );
}
