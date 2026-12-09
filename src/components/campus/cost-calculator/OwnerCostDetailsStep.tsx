import { useMemo } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { calculateActualCost, type PropertyCosts } from "@/lib/costCalculator";
import { DEFAULT_CALCULATOR_INPUTS, formatINR } from "@/lib/costConfig";
import { ownerCostDetailsSchema, type OwnerCostDetailsValues } from "./ownerCostSchema";

interface OwnerCostDetailsStepProps {
  defaultValues: OwnerCostDetailsValues;
  busy: boolean;
  onBack: () => void;
  onSubmitCosts: (values: OwnerCostDetailsValues) => void | Promise<void>;
}

export function OwnerCostDetailsStep({
  defaultValues,
  busy,
  onBack,
  onSubmitCosts,
}: OwnerCostDetailsStepProps) {
  const {
    register,
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<OwnerCostDetailsValues>({
    resolver: zodResolver(ownerCostDetailsSchema) as never,
    defaultValues,
  });

  const foodPlans = useFieldArray({ control, name: "food_plans" });
  const otherCharges = useFieldArray({ control, name: "other_charges" });
  const sharingOptions = useFieldArray({ control, name: "sharing_options" });

  const watched = watch();

  const previewResult = useMemo(() => {
    const previewCosts: PropertyCosts = {
      property_id: "preview",
      monthly_rent: Number(watched.monthly_rent) || 0,
      security_deposit: Number(watched.security_deposit) || 0,
      deposit_refundable: Boolean(watched.deposit_refundable),
      brokerage_fee: Number(watched.brokerage_fee) || 0,
      maintenance_monthly: Number(watched.maintenance_monthly) || 0,
      electricity_mode: watched.electricity_mode,
      electricity_fixed_monthly: Number(watched.electricity_fixed_monthly) || 0,
      electricity_rate_per_unit: Number(watched.electricity_rate_per_unit) || 0,
      ac_extra_monthly: Number(watched.ac_extra_monthly) || 0,
      water_mode: watched.water_mode,
      water_monthly: Number(watched.water_monthly) || 0,
      wifi_mode: watched.wifi_mode,
      wifi_monthly: Number(watched.wifi_monthly) || 0,
      food_mode: watched.food_mode,
      food_plans: watched.food_plans ?? [],
      laundry_mode: watched.laundry_mode,
      laundry_monthly: Number(watched.laundry_monthly) || 0,
      cleaning_monthly: Number(watched.cleaning_monthly) || 0,
      parking_monthly: Number(watched.parking_monthly) || 0,
      other_charges: watched.other_charges ?? [],
      sharing_options: watched.sharing_options ?? [],
      distance_to_campus_km: Number(watched.distance_to_campus_km) || 0,
    };
    const firstFood = previewCosts.food_plans[0]?.name ?? "none";
    return calculateActualCost(previewCosts, {
      ...DEFAULT_CALCULATOR_INPUTS,
      foodPlan: previewCosts.food_mode === "optional" ? firstFood : "none",
      laundryOpted: previewCosts.laundry_mode === "paid",
      sharingType: previewCosts.sharing_options[0]?.type ?? "",
    });
  }, [watched]);

  return (
    <form className="profile-form space-y-6" onSubmit={handleSubmit(onSubmitCosts)}>
      <div>
        <span className="eyebrow">STEP 2 OF 2 · TRANSPARENT PRICING</span>
        <h2 className="mt-1">Actual Cost Details</h2>
        <p className="text-xs text-muted-foreground">
          Add accurate utilities, food, deposit terms, and distance so students see real monthly
          costs upfront.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="cost-rent">Base monthly rent (₹)</Label>
          <Input id="cost-rent" type="number" min={0} {...register("monthly_rent")} />
          {errors.monthly_rent && (
            <p className="text-xs text-destructive">{errors.monthly_rent.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cost-distance">Distance to campus (km)</Label>
          <Input
            id="cost-distance"
            type="number"
            step="0.1"
            min={0}
            {...register("distance_to_campus_km")}
          />
          <p className="text-[11px] text-muted-foreground">
            Used to estimate student commute costs.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cost-deposit">Security deposit (₹)</Label>
          <Input id="cost-deposit" type="number" min={0} {...register("security_deposit")} />
        </div>

        <div className="flex items-center justify-between rounded-md border border-border px-3 py-2 self-end">
          <div>
            <Label htmlFor="cost-refundable" className="text-xs font-medium">
              Deposit is refundable
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Refundable deposits show as locked-in money.
            </p>
          </div>
          <Controller
            control={control}
            name="deposit_refundable"
            render={({ field }) => (
              <Switch
                id="cost-refundable"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cost-brokerage">Brokerage / onboarding fee (₹ one-time)</Label>
          <Input id="cost-brokerage" type="number" min={0} {...register("brokerage_fee")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cost-maintenance">Monthly maintenance (₹)</Label>
          <Input id="cost-maintenance" type="number" min={0} {...register("maintenance_monthly")} />
        </div>
      </div>

      <div className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">Electricity &amp; AC</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="electricity-mode">Electricity billing mode</Label>
            <select
              id="electricity-mode"
              className="field"
              {...register("electricity_mode")}
            >
              <option value="included">Included in rent</option>
              <option value="fixed">Fixed monthly amount</option>
              <option value="per_unit">Metered (per unit rate)</option>
              <option value="split_actual">Split actual bill among occupants</option>
            </select>
          </div>

          {(watched.electricity_mode === "fixed" || watched.electricity_mode === "split_actual") && (
            <div className="space-y-1.5">
              <Label htmlFor="electricity-fixed">
                {watched.electricity_mode === "split_actual"
                  ? "Estimated total bill to split (₹/mo)"
                  : "Fixed monthly electricity (₹)"}
              </Label>
              <Input
                id="electricity-fixed"
                type="number"
                min={0}
                {...register("electricity_fixed_monthly")}
              />
            </div>
          )}

          {watched.electricity_mode === "per_unit" && (
            <div className="space-y-1.5">
              <Label htmlFor="electricity-rate">Rate per unit (₹/kWh)</Label>
              <Input
                id="electricity-rate"
                type="number"
                step="0.5"
                min={0}
                {...register("electricity_rate_per_unit")}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="ac-extra">AC extra monthly charge (₹, optional)</Label>
            <Input id="ac-extra" type="number" min={0} {...register("ac_extra_monthly")} />
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">Water, Wi-Fi &amp; Laundry</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="water-mode">Water</Label>
            <select id="water-mode" className="field" {...register("water_mode")}>
              <option value="included">Included in rent</option>
              <option value="fixed">Fixed monthly fee</option>
            </select>
          </div>
          {watched.water_mode === "fixed" && (
            <div className="space-y-1.5">
              <Label htmlFor="water-monthly">Monthly water charge (₹)</Label>
              <Input id="water-monthly" type="number" min={0} {...register("water_monthly")} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="wifi-mode">Wi-Fi</Label>
            <select id="wifi-mode" className="field" {...register("wifi_mode")}>
              <option value="included">Included in rent</option>
              <option value="fixed">Fixed monthly bill (split by occupants)</option>
            </select>
          </div>
          {watched.wifi_mode === "fixed" && (
            <div className="space-y-1.5">
              <Label htmlFor="wifi-monthly">Monthly Wi-Fi charge (₹)</Label>
              <Input id="wifi-monthly" type="number" min={0} {...register("wifi_monthly")} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="laundry-mode">Laundry</Label>
            <select id="laundry-mode" className="field" {...register("laundry_mode")}>
              <option value="self">Self-managed</option>
              <option value="included">Included in rent</option>
              <option value="paid">Paid optional service</option>
            </select>
          </div>
          {watched.laundry_mode === "paid" && (
            <div className="space-y-1.5">
              <Label htmlFor="laundry-monthly">Monthly laundry fee (₹)</Label>
              <Input id="laundry-monthly" type="number" min={0} {...register("laundry_monthly")} />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="cleaning-monthly">Housekeeping / cleaning (₹/mo)</Label>
            <Input id="cleaning-monthly" type="number" min={0} {...register("cleaning_monthly")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="parking-monthly">Vehicle parking (₹/mo)</Label>
            <Input id="parking-monthly" type="number" min={0} {...register("parking_monthly")} />
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t pt-4">
        <h3 className="text-sm font-semibold">Food &amp; Meal Plans</h3>
        <div className="space-y-1.5">
          <Label htmlFor="food-mode">Food availability</Label>
          <select id="food-mode" className="field" {...register("food_mode")}>
            <option value="not_available">Not available</option>
            <option value="included">Included in rent</option>
            <option value="optional">Optional meal plans</option>
          </select>
        </div>

        {watched.food_mode === "optional" && (
          <div className="space-y-2">
            {foodPlans.fields.map((field, index) => (
              <div key={field.id} className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-5">
                  <Label className="text-xs">Plan name</Label>
                  <Input
                    placeholder="e.g. 2 Meals"
                    {...register(`food_plans.${index}.name`)}
                  />
                </div>
                <div className="col-span-3">
                  <Label className="text-xs">₹ / month</Label>
                  <Input type="number" min={0} {...register(`food_plans.${index}.monthly_price`)} />
                </div>
                <div className="col-span-3">
                  <Label className="text-xs">Meals/day</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    {...register(`food_plans.${index}.meals_per_day`)}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove meal plan"
                  onClick={() => foodPlans.remove(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                foodPlans.append({ name: "2 Meals", monthly_price: 3000, meals_per_day: 2 })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add meal plan
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3 border-t pt-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Room Sharing Tiers (optional)</h3>
            <p className="text-[11px] text-muted-foreground">
              Let students switch between single, double, or triple occupancy rent.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={sharingOptions.fields.length >= 3}
            onClick={() =>
              sharingOptions.append({
                type: "double",
                rent_per_person: Number(watched.monthly_rent) || 0,
                available_beds: 2,
              })
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add tier
          </Button>
        </div>

        {sharingOptions.fields.map((field, index) => (
          <div key={field.id} className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-4">
              <Label className="text-xs">Sharing</Label>
              <select className="field" {...register(`sharing_options.${index}.type`)}>
                <option value="single">Single</option>
                <option value="double">Double</option>
                <option value="triple">Triple</option>
              </select>
            </div>
            <div className="col-span-4">
              <Label className="text-xs">Rent / person (₹)</Label>
              <Input
                type="number"
                min={0}
                {...register(`sharing_options.${index}.rent_per_person`)}
              />
            </div>
            <div className="col-span-3">
              <Label className="text-xs">Beds</Label>
              <Input
                type="number"
                min={0}
                {...register(`sharing_options.${index}.available_beds`)}
              />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove sharing option"
              onClick={() => sharingOptions.remove(index)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      <div className="space-y-3 border-t pt-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Other Charges (optional)</h3>
            <p className="text-[11px] text-muted-foreground">
              Agreement fees, keycard deposits, society charges, etc.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              otherCharges.append({ label: "Agreement fee", amount: 500, frequency: "one_time" })
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add charge
          </Button>
        </div>

        {otherCharges.fields.map((field, index) => (
          <div key={field.id} className="grid grid-cols-12 gap-2 items-end">
            <div className="col-span-5">
              <Label className="text-xs">Label</Label>
              <Input {...register(`other_charges.${index}.label`)} />
            </div>
            <div className="col-span-3">
              <Label className="text-xs">Amount (₹)</Label>
              <Input type="number" min={0} {...register(`other_charges.${index}.amount`)} />
            </div>
            <div className="col-span-3">
              <Label className="text-xs">Frequency</Label>
              <select className="field" {...register(`other_charges.${index}.frequency`)}>
                <option value="monthly">Monthly</option>
                <option value="one_time">One-time</option>
              </select>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove other charge"
              onClick={() => otherCharges.remove(index)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      <Card className="bg-secondary/60 border-primary/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Live Student Preview</CardTitle>
          <CardDescription className="text-xs">
            How this listing&apos;s cost badge and 10-month summary will look to students
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          <div className="rounded-md border border-border bg-card px-3 py-2 font-medium">
            Rent {formatINR(previewResult.listedRent)} {"->"} Actual{" "}
            <strong className="text-[var(--primary-strong)]">
              ~{formatINR(previewResult.effectiveMonthlyCost)}/mo
            </strong>
            {previewResult.hiddenCostGap > 0 && (
              <span className="ml-2 text-muted-foreground">
                (+{formatINR(previewResult.hiddenCostGap)}/mo · +{previewResult.hiddenCostGapPercent}%)
              </span>
            )}
          </div>
          <p className="text-muted-foreground">
            10-month total: <strong>{formatINR(previewResult.totalForStay)}</strong>
            {previewResult.lockedInDeposit > 0
              ? ` · Refundable deposit (locked-in): ${formatINR(previewResult.lockedInDeposit)}`
              : ""}
          </p>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3 pt-2">
        <Button type="button" variant="outline" disabled={busy} onClick={onBack}>
          Back to property details
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving cost details…" : "Save & submit listing"}
        </Button>
      </div>
    </form>
  );
}

