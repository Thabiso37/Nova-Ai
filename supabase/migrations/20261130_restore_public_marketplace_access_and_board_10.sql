-- Restore least-privilege public marketplace reads and seller-owned location writes.
-- Public area reads deliberately exclude latitude/longitude and review metadata.

GRANT SELECT (user_id, store_name, store_slug, description, status, store_banner_url, store_background_color, whatsapp_phone)
ON public.seller_stores TO anon;

GRANT SELECT (user_id, province, city, suburb, public_location_enabled, approval_status)
ON public.seller_public_locations TO anon;

GRANT SELECT (user_id, province, city, suburb, latitude, longitude, public_location_enabled, approval_status, updated_at)
ON public.seller_public_locations TO authenticated;
GRANT INSERT (user_id, province, city, suburb, latitude, longitude, public_location_enabled, updated_at)
ON public.seller_public_locations TO authenticated;
GRANT UPDATE (user_id, province, city, suburb, latitude, longitude, public_location_enabled, updated_at)
ON public.seller_public_locations TO authenticated;

-- Wishlist Footer is the tenth board in the application and must be accepted by storage constraints.
ALTER TABLE public.novaai_ad_campaigns
  DROP CONSTRAINT IF EXISTS novaai_ad_campaigns_slot_id_check,
  DROP CONSTRAINT IF EXISTS novaai_ad_campaigns_slot_ids_check;
ALTER TABLE public.novaai_ad_campaigns
  ADD CONSTRAINT novaai_ad_campaigns_slot_id_check
    CHECK (slot_id = ANY (ARRAY['home_hero','shop_tv','cart_banner','wishlist_banner','motors_banner','property_banner','shop_footer','motors_footer','property_footer','wishlist_footer']::text[])),
  ADD CONSTRAINT novaai_ad_campaigns_slot_ids_check
    CHECK (
      cardinality(slot_ids) BETWEEN 1 AND 10
      AND slot_ids <@ ARRAY['home_hero','shop_tv','cart_banner','wishlist_banner','motors_banner','property_banner','shop_footer','motors_footer','property_footer','wishlist_footer']::text[]
    );

CREATE OR REPLACE FUNCTION public.record_novaai_ad_visit_v1(
  p_event_id uuid,
  p_campaign_code text,
  p_board_id text,
  p_landing_path text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  inserted_count integer;
BEGIN
  IF p_event_id IS NULL
     OR p_campaign_code IS NULL
     OR p_board_id IS NULL
     OR length(trim(p_campaign_code)) = 0
     OR length(trim(p_campaign_code)) > 150
     OR trim(p_campaign_code) !~ '^[A-Za-z0-9_-]{1,150}$'
     OR length(trim(p_board_id)) = 0
     OR length(trim(p_board_id)) > 100 THEN
    RAISE EXCEPTION 'Invalid visit event';
  END IF;

  IF trim(p_board_id) NOT IN (
    'home_hero','shop_tv','cart_banner','wishlist_banner','motors_banner',
    'property_banner','shop_footer','motors_footer','property_footer','wishlist_footer'
  ) THEN
    RAISE EXCEPTION 'Unknown advertising board';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.novaai_ad_campaigns c
    WHERE c.campaign_code = trim(p_campaign_code)
  ) THEN
    RAISE EXCEPTION 'Unknown campaign';
  END IF;

  INSERT INTO private.novaai_ad_visit_events (
    event_id, campaign_code, board_id, landing_path
  ) VALUES (
    p_event_id, trim(p_campaign_code), trim(p_board_id), left(coalesce(p_landing_path, '/'), 500)
  )
  ON CONFLICT (event_id) DO NOTHING;

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  RETURN inserted_count = 1;
END;
$function$;
