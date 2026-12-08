import { useEffect, useState } from "react";
import { Bike, Bus, Footprints, Train, Car } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { CalculatorInputs, PropertyCosts } from "@/lib/costCalculator";
import {
  AC_USAGE_CONFIG,
  COMMUTE_DAYS_RANGE,
  COMMUTE_MODE_CONFIG,
  STAY_DURATION_RANGE,
  formatINR,
  type AcUsage,
  type CommuteMode,
  type SharingType,
} from "@/lib/costConfig";

interface CalculatorControlsProps {
  costs: PropertyCosts;
  inputs: CalculatorInputs;
  onChange: <K extends keyof CalculatorInputs>(key: K, value: CalculatorInputs[K]) => void;
}

const COMMUTE_ICONS: Record<CommuteMode, typeof Footprints> = {
  walk: Footprints,
  bus: Bus,
  bike: Bike,
  metro: Train,
  auto: Car,
};

export function CalculatorControls({ costs, inputs, onChange }: CalculatorControlsProps) {
  // Local state + 120ms debounce on slider drag for smooth 60fps interaction
  const [sliderDuration, setSliderDuration] = useState<number>(inputs.stayDurationMonths);

  useEffect(() => {
    setSliderDuration(inputs.stayDurationMonths);
  }, [inputs.stayDurationMonths]);

  useEffect(() => {
    if (sliderDuration === inputs.stayDurationMonths) return;
    const timer = setTimeout(() => {
      onChange("stayDurationMonths", sliderDuration);
    }, 120);
    return () => clearTimeout(timer);
  }, [sliderDuration, inputs.stayDurationMonths, onChange]);

  const showOccupants = costs.electricity_mode === "split_actual" || costs.wifi_mode === "fixed";

  return (
    <div className="space-y-5">
      {costs.sharing_options.length > 0 && (
        <div className="space-y-2">
          <Label
            id="sharing-type-label"
            className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Room sharing option
          </Label>
          <Tabs
            aria-labelledby="sharing-type-label"
            value={inputs.sharingType || costs.sharing_options[0]?.type || ""}
            onValueChange={(val) => onChange("sharingType", val as SharingType)}
          >
            <TabsList className="w-full grid grid-cols-3 h-auto p-1">
              {costs.sharing_options.map((opt) => (
                <TabsTrigger
                  key={opt.type}
                  value={opt.type}
                  className="flex flex-col py-1.5 text-xs capitalize"
                >
                  <span>{opt.type}</span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    {formatINR(opt.rent_per_person)}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      )}

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="stay-duration-slider"
            className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Stay duration
          </Label>
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {sliderDuration} {sliderDuration === 1 ? "month" : "months"}
          </span>
        </div>
        <Slider
          id="stay-duration-slider"
          aria-label="Stay duration in months"
          min={STAY_DURATION_RANGE.min}
          max={STAY_DURATION_RANGE.max}
          step={1}
          value={[sliderDuration]}
          onValueChange={(vals) => {
            const next = vals[0];
            if (typeof next === "number") setSliderDuration(next);
          }}
        />
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{STAY_DURATION_RANGE.min} mo</span>
          <span>10 mo (academic yr)</span>
          <span>{STAY_DURATION_RANGE.max} mo</span>
        </div>
      </div>

      {costs.food_mode === "optional" && costs.food_plans.length > 0 && (
        <div className="space-y-2">
          <Label
            htmlFor="food-plan-select"
            className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Meal / Tiffin plan
          </Label>
          <Select
            value={inputs.foodPlan || "none"}
            onValueChange={(val) => onChange("foodPlan", val)}
          >
            <SelectTrigger id="food-plan-select">
              <SelectValue placeholder="Choose meal plan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No meal plan (₹0/mo)</SelectItem>
              {costs.food_plans.map((plan) => (
                <SelectItem key={plan.name} value={plan.name}>
                  {plan.name} · {plan.meals_per_day} meals/day ({formatINR(plan.monthly_price)}/mo)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label
            id="commute-mode-label"
            className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            Daily commute to campus ({costs.distance_to_campus_km} km)
          </Label>
        </div>
        <ToggleGroup
          type="single"
          aria-labelledby="commute-mode-label"
          value={inputs.commuteMode}
          onValueChange={(val) => {
            if (val) onChange("commuteMode", val as CommuteMode);
          }}
          className="grid grid-cols-3 sm:grid-cols-5 gap-1.5"
        >
          {(Object.keys(COMMUTE_MODE_CONFIG) as CommuteMode[]).map((mode) => {
            const spec = COMMUTE_MODE_CONFIG[mode];
            const Icon = COMMUTE_ICONS[mode];
            return (
              <ToggleGroupItem
                key={mode}
                value={mode}
                variant="outline"
                size="sm"
                aria-label={`${spec.label} (${spec.description})`}
                className="flex flex-col h-auto py-2 px-1.5 gap-0.5 text-xs data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{spec.label}</span>
                <span className="text-[10px] opacity-75">{spec.description}</span>
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>

        {inputs.commuteMode !== "walk" && costs.distance_to_campus_km > 0 && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <Label htmlFor="commute-days" className="text-xs text-muted-foreground">
              Campus days / month
            </Label>
            <Input
              id="commute-days"
              type="number"
              className="w-24 h-8 text-xs"
              min={COMMUTE_DAYS_RANGE.min}
              max={COMMUTE_DAYS_RANGE.max}
              value={inputs.commuteDaysPerMonth}
              onChange={(e) =>
                onChange(
                  "commuteDaysPerMonth",
                  Math.min(COMMUTE_DAYS_RANGE.max, Math.max(0, Number(e.target.value) || 0)),
                )
              }
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label
            htmlFor="ac-usage-select"
            className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          >
            AC usage
          </Label>
          <Select
            value={inputs.acUsage}
            onValueChange={(val) => onChange("acUsage", val as AcUsage)}
          >
            <SelectTrigger id="ac-usage-select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(AC_USAGE_CONFIG) as AcUsage[]).map((mode) => (
                <SelectItem key={mode} value={mode}>
                  {AC_USAGE_CONFIG[mode].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {costs.electricity_mode === "per_unit" && (
          <div className="space-y-2">
            <Label
              htmlFor="monthly-units-input"
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Base units / month (excl. AC)
            </Label>
            <Input
              id="monthly-units-input"
              type="number"
              min={0}
              max={2000}
              value={inputs.estimatedMonthlyUnits}
              onChange={(e) =>
                onChange("estimatedMonthlyUnits", Math.max(0, Number(e.target.value) || 0))
              }
            />
          </div>
        )}

        {showOccupants && (
          <div className="space-y-2">
            <Label
              htmlFor="occupants-input"
              className="text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Occupants sharing bills
            </Label>
            <Input
              id="occupants-input"
              type="number"
              min={1}
              max={10}
              value={inputs.numberOfOccupants}
              onChange={(e) =>
                onChange("numberOfOccupants", Math.max(1, Math.round(Number(e.target.value) || 1)))
              }
            />
          </div>
        )}
      </div>

      <div className="space-y-3 pt-1">
        {costs.laundry_mode === "paid" && (
          <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
            <div>
              <Label htmlFor="laundry-switch" className="text-xs font-medium text-foreground">
                Include paid laundry ({formatINR(costs.laundry_monthly)}/mo)
              </Label>
              <p className="text-[11px] text-muted-foreground">Optional weekly laundry service</p>
            </div>
            <Switch
              id="laundry-switch"
              checked={inputs.laundryOpted}
              onCheckedChange={(checked) => onChange("laundryOpted", checked)}
            />
          </div>
        )}

        {!costs.deposit_refundable && costs.security_deposit > 0 && (
          <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2">
            <div>
              <Label htmlFor="deposit-cost-switch" className="text-xs font-medium text-foreground">
                Count non-refundable deposit as real cost
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Amortizes {formatINR(costs.security_deposit)} across your stay duration
              </p>
            </div>
            <Switch
              id="deposit-cost-switch"
              checked={inputs.includeDepositAsCost}
              onCheckedChange={(checked) => onChange("includeDepositAsCost", checked)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
