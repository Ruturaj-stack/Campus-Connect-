CREATE TYPE public.electricity_mode AS ENUM ('included', 'fixed', 'per_unit', 'split_actual');
CREATE TYPE public.water_mode AS ENUM ('included', 'fixed');
CREATE TYPE public.wifi_mode AS ENUM ('included', 'fixed');
CREATE TYPE public.food_mode AS ENUM ('not_available', 'included', 'optional');
CREATE TYPE public.laundry_mode AS ENUM ('included', 'paid', 'self');

CREATE TABLE public.property_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id uuid NOT NULL UNIQUE REFERENCES public.properties(id) ON DELETE CASCADE,
  monthly_rent numeric NOT NULL DEFAULT 0 CHECK (monthly_rent >= 0),
  security_deposit numeric NOT NULL DEFAULT 0 CHECK (security_deposit >= 0),
  deposit_refundable boolean NOT NULL DEFAULT true,
  brokerage_fee numeric NOT NULL DEFAULT 0 CHECK (brokerage_fee >= 0),
  maintenance_monthly numeric NOT NULL DEFAULT 0 CHECK (maintenance_monthly >= 0),
  electricity_mode public.electricity_mode NOT NULL DEFAULT 'included',
  electricity_fixed_monthly numeric NOT NULL DEFAULT 0 CHECK (electricity_fixed_monthly >= 0),
  electricity_rate_per_unit numeric NOT NULL DEFAULT 0 CHECK (electricity_rate_per_unit >= 0),
  ac_extra_monthly numeric NOT NULL DEFAULT 0 CHECK (ac_extra_monthly >= 0),
  water_mode public.water_mode NOT NULL DEFAULT 'included',
  water_monthly numeric NOT NULL DEFAULT 0 CHECK (water_monthly >= 0),
  wifi_mode public.wifi_mode NOT NULL DEFAULT 'included',
  wifi_monthly numeric NOT NULL DEFAULT 0 CHECK (wifi_monthly >= 0),
  food_mode public.food_mode NOT NULL DEFAULT 'not_available',
  food_plans jsonb NOT NULL DEFAULT '[]'::jsonb,
  laundry_mode public.laundry_mode NOT NULL DEFAULT 'self',
  laundry_monthly numeric NOT NULL DEFAULT 0 CHECK (laundry_monthly >= 0),
  cleaning_monthly numeric NOT NULL DEFAULT 0 CHECK (cleaning_monthly >= 0),
  parking_monthly numeric NOT NULL DEFAULT 0 CHECK (parking_monthly >= 0),
  other_charges jsonb NOT NULL DEFAULT '[]'::jsonb,
  sharing_options jsonb NOT NULL DEFAULT '[]'::jsonb,
  distance_to_campus_km numeric NOT NULL DEFAULT 0 CHECK (distance_to_campus_km >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX property_costs_property_id_idx ON public.property_costs(property_id);

CREATE FUNCTION public.touch_property_costs_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END
$$;

CREATE TRIGGER property_costs_updated_at
  BEFORE UPDATE ON public.property_costs
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_property_costs_updated_at();

GRANT SELECT ON public.property_costs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.property_costs TO authenticated;
GRANT ALL ON public.property_costs TO service_role;

ALTER TABLE public.property_costs ENABLE ROW LEVEL SECURITY;

CREATE POLICY property_costs_read ON public.property_costs
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND (p.status = 'approved' OR p.owner_id = (select auth.uid()) OR public.is_admin(p.institution_id))
    )
  );

CREATE POLICY property_costs_insert ON public.property_costs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.owner_id = (select auth.uid())
        AND (select public.active_user())
    )
  );

CREATE POLICY property_costs_update ON public.property_costs
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.owner_id = (select auth.uid())
        AND (select public.active_user())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.owner_id = (select auth.uid())
        AND (select public.active_user())
    )
  );

CREATE POLICY property_costs_delete ON public.property_costs
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.properties p
      WHERE p.id = property_id
        AND p.owner_id = (select auth.uid())
        AND (select public.active_user())
    )
  );

ALTER PUBLICATION supabase_realtime ADD TABLE public.property_costs;

-- Persist student/user actual cost calculator defaults across devices
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS calculator_preferences jsonb NOT NULL DEFAULT '{}'::jsonb;

-- Seed sample cost configurations for up to 5 existing properties for testing
WITH ranked_properties AS (
  SELECT id, rent, deposit, row_number() OVER (ORDER BY created_at ASC) AS rn
  FROM public.properties
  LIMIT 5
)
INSERT INTO public.property_costs (
  property_id,
  monthly_rent,
  security_deposit,
  deposit_refundable,
  brokerage_fee,
  maintenance_monthly,
  electricity_mode,
  electricity_fixed_monthly,
  electricity_rate_per_unit,
  ac_extra_monthly,
  water_mode,
  water_monthly,
  wifi_mode,
  wifi_monthly,
  food_mode,
  food_plans,
  laundry_mode,
  laundry_monthly,
  cleaning_monthly,
  parking_monthly,
  other_charges,
  sharing_options,
  distance_to_campus_km
)
SELECT
  p.id,
  p.rent,
  p.deposit,
  CASE WHEN p.rn = 4 THEN false ELSE true END,
  CASE p.rn
    WHEN 1 THEN 0
    WHEN 2 THEN 2500
    WHEN 3 THEN 4000
    WHEN 4 THEN 0
    ELSE 3000
  END,
  CASE p.rn
    WHEN 1 THEN 300
    WHEN 2 THEN 500
    WHEN 3 THEN 750
    WHEN 4 THEN 0
    ELSE 600
  END,
  CASE p.rn
    WHEN 1 THEN 'per_unit'::public.electricity_mode
    WHEN 2 THEN 'fixed'::public.electricity_mode
    WHEN 3 THEN 'split_actual'::public.electricity_mode
    WHEN 4 THEN 'included'::public.electricity_mode
    ELSE 'per_unit'::public.electricity_mode
  END,
  CASE p.rn WHEN 2 THEN 900 WHEN 3 THEN 2200 ELSE 0 END,
  CASE p.rn WHEN 1 THEN 9 WHEN 5 THEN 10 ELSE 0 END,
  CASE p.rn WHEN 1 THEN 1500 WHEN 2 THEN 1800 WHEN 3 THEN 1200 ELSE 0 END,
  CASE p.rn WHEN 3 THEN 'fixed'::public.water_mode ELSE 'included'::public.water_mode END,
  CASE p.rn WHEN 3 THEN 250 ELSE 0 END,
  CASE p.rn WHEN 1 THEN 'fixed'::public.wifi_mode WHEN 3 THEN 'fixed'::public.wifi_mode ELSE 'included'::public.wifi_mode END,
  CASE p.rn WHEN 1 THEN 600 WHEN 3 THEN 900 ELSE 0 END,
  CASE p.rn
    WHEN 1 THEN 'optional'::public.food_mode
    WHEN 2 THEN 'included'::public.food_mode
    WHEN 3 THEN 'not_available'::public.food_mode
    WHEN 4 THEN 'optional'::public.food_mode
    ELSE 'optional'::public.food_mode
  END,
  CASE p.rn
    WHEN 1 THEN '[{"name":"2 Meals (Breakfast + Dinner)","monthly_price":3200,"meals_per_day":2},{"name":"3 Meals Full Tiffin","monthly_price":4500,"meals_per_day":3}]'::jsonb
    WHEN 4 THEN '[{"name":"Dinner Only","monthly_price":2200,"meals_per_day":1},{"name":"All Meals","monthly_price":4200,"meals_per_day":3}]'::jsonb
    WHEN 5 THEN '[{"name":"Lunch + Dinner","monthly_price":3600,"meals_per_day":2}]'::jsonb
    ELSE '[]'::jsonb
  END,
  CASE p.rn
    WHEN 1 THEN 'paid'::public.laundry_mode
    WHEN 2 THEN 'included'::public.laundry_mode
    WHEN 3 THEN 'self'::public.laundry_mode
    WHEN 4 THEN 'paid'::public.laundry_mode
    ELSE 'included'::public.laundry_mode
  END,
  CASE p.rn WHEN 1 THEN 500 WHEN 4 THEN 450 ELSE 0 END,
  CASE p.rn WHEN 1 THEN 250 WHEN 3 THEN 400 ELSE 0 END,
  CASE p.rn WHEN 2 THEN 300 WHEN 5 THEN 500 ELSE 0 END,
  CASE p.rn
    WHEN 1 THEN '[{"label":"Keycard & onboarding","amount":500,"frequency":"one_time"}]'::jsonb
    WHEN 3 THEN '[{"label":"Society amenity fee","amount":300,"frequency":"monthly"},{"label":"Agreement stamp duty","amount":1200,"frequency":"one_time"}]'::jsonb
    ELSE '[]'::jsonb
  END,
  jsonb_build_array(
    jsonb_build_object('type', 'single', 'rent_per_person', round(p.rent * 1.35), 'available_beds', 1),
    jsonb_build_object('type', 'double', 'rent_per_person', p.rent, 'available_beds', 2),
    jsonb_build_object('type', 'triple', 'rent_per_person', round(p.rent * 0.8), 'available_beds', 3)
  ),
  CASE p.rn
    WHEN 1 THEN 1.2
    WHEN 2 THEN 0.6
    WHEN 3 THEN 2.8
    WHEN 4 THEN 3.5
    ELSE 1.8
  END
FROM ranked_properties p
ON CONFLICT (property_id) DO NOTHING;
