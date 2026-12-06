# Actual Cost Calculator

CampusConnect's Actual Cost Calculator computes the true monthly and total stay cost of a student accommodation beyond its listed base rent.

## Data Model

### `public.property_costs` (`drizzle/migrations/0011_property_costs.sql`)

A 1:1 table linked to `public.properties(id)` (`ON DELETE CASCADE`, `UNIQUE(property_id)`):

- **Core rent & move-in**: `monthly_rent`, `security_deposit`, `deposit_refundable`, `brokerage_fee`, `maintenance_monthly`
- **Electricity & AC**: `electricity_mode` (`included | fixed | per_unit | split_actual`), `electricity_fixed_monthly`, `electricity_rate_per_unit`, `ac_extra_monthly`
- **Utilities**: `water_mode` (`included | fixed`) + `water_monthly`, `wifi_mode` (`included | fixed`) + `wifi_monthly`
- **Food**: `food_mode` (`not_available | included | optional`) + `food_plans` (`jsonb`: `[{ name, monthly_price, meals_per_day }]`)
- **Services & extras**: `laundry_mode` (`included | paid | self`) + `laundry_monthly`, `cleaning_monthly`, `parking_monthly`, `other_charges` (`jsonb`: `[{ label, amount, frequency: 'monthly' | 'one_time' }]`)
- **Room tiers & campus proximity**: `sharing_options` (`jsonb`: `[{ type: 'single' | 'double' | 'triple', rent_per_person, available_beds }]`), `distance_to_campus_km`
- **RLS & Realtime**: Public read for approved listings (or owner/admin), owner-only writes, indexed on `property_id`, and enabled in `supabase_realtime`.

### User Preferences (`profiles.calculator_preferences`)

Student calculator defaults (`sharingType`, `stayDurationMonths`, `foodPlan`, `laundryOpted`, `acUsage`, `estimatedMonthlyUnits`, `numberOfOccupants`, `commuteMode`, `commuteDaysPerMonth`, `includeDepositAsCost`) are saved in `localStorage` and synced to `profiles.calculator_preferences` when signed in.

## Calculation Formulas (`src/lib/costCalculator.ts` & `src/lib/costConfig.ts`)

All values are rounded to whole rupees (`INR`, formatted via `en-IN`).

1. **Base Rent (`listedRent`)**:
   - Uses `sharing_options` match (`rent_per_person`) if `sharingType` matches; otherwise falls back to `monthly_rent`.
2. **Electricity & AC**:
   - `included`: ₹0 (+ scaled `ac_extra_monthly` if an AC surcharge is set).
   - `fixed`: `electricity_fixed_monthly + ac_extra_monthly * acMultiplier`.
   - `per_unit`: `(estimatedMonthlyUnits + acEstimatedUnits) * electricity_rate_per_unit + ac_extra_monthly * acMultiplier` (sets `lowConfidence = true`).
   - `split_actual`: `(electricity_fixed_monthly + ac_extra_monthly * acMultiplier) / numberOfOccupants` (sets `lowConfidence = true`).
3. **Wi-Fi & Water**:
   - `included` -> ₹0 (`included: true`).
   - `fixed` -> `water_monthly`; Wi-Fi splits `wifi_monthly / numberOfOccupants`.
4. **Food, Laundry, Cleaning, Parking & Other Monthly Charges**:
   - Food `optional` looks up the selected plan in `food_plans`.
   - Laundry `paid` adds `laundry_monthly` when `laundryOpted` is `true`.
5. **Commute**:
   - `distance_to_campus_km * 2 * ratePerKm * commuteDaysPerMonth`, using rates in `src/lib/costConfig.ts` (`COMMUTE_MODE_CONFIG`).
6. **One-Time & Deposit Treatment**:
   - **Refundable deposits** (`deposit_refundable = true`) are tracked separately as `lockedInDeposit` ("locked-in money") and excluded from `totalForStay`.
   - **Non-refundable deposits** (`deposit_refundable = false`) are added to `oneTimeTotal` and `totalForStay` when `includeDepositAsCost = true`.
7. **Totals & Hidden Cost Gap**:
   - `monthlyTotal = sum(monthlyBreakdown)`
   - `totalForStay = monthlyTotal * stayDurationMonths + oneTimeTotal`
   - `effectiveMonthlyCost = round(totalForStay / stayDurationMonths)`
   - `hiddenCostGap = effectiveMonthlyCost - listedRent`
   - `hiddenCostGapPercent = round((hiddenCostGap / listedRent) * 100)`

## How to Extend

- **New commute mode or rate**: Add the mode to `CommuteMode` and `COMMUTE_MODE_CONFIG` in `src/lib/costConfig.ts`.
- **New recurring or one-time fee**: Add a column to `property_costs` (new SQL migration + `src/integrations/supabase/types.ts`), map it in `normalizePropertyCosts` and `calculateActualCost` in `src/lib/costCalculator.ts`, and expose an input in `OwnerCostDetailsStep.tsx`.
- **New preference default**: Add the field to `CalculatorPreferences` and `sanitizePreferences` in `src/hooks/use-calculator-preferences.ts`.
