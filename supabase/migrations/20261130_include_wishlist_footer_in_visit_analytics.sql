-- Include Wishlist Footer in the board-level visit analytics output.
CREATE OR REPLACE FUNCTION public.get_novaai_ad_visit_analytics_v1()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'private', 'auth'
AS $function$
DECLARE
  result jsonb;
BEGIN
  IF NOT private.is_novaai_admin() THEN
    RAISE EXCEPTION 'Administrator access required' USING errcode='42501';
  END IF;

  WITH campaign_visit_counts AS (
    SELECT campaign_code,count(*)::bigint AS visit_count,max(created_at) AS last_visit_at
    FROM private.novaai_ad_visit_events
    GROUP BY campaign_code
  ),
  campaign_rows AS (
    SELECT c.campaign_code,c.title,
           coalesce(s.share_count,0)::bigint AS share_count,
           coalesce(v.visit_count,0)::bigint AS visit_count,
           v.last_visit_at
    FROM public.novaai_ad_campaigns c
    LEFT JOIN private.novaai_ad_campaign_share_counts s ON s.campaign_code=c.campaign_code
    LEFT JOIN campaign_visit_counts v ON v.campaign_code=c.campaign_code
  ),
  board_rows AS (
    SELECT boards.board_id,count(events.event_id)::bigint AS visit_count
    FROM unnest(ARRAY[
      'home_hero','shop_tv','cart_banner','wishlist_banner','motors_banner',
      'property_banner','shop_footer','motors_footer','property_footer','wishlist_footer'
    ]::text[]) AS boards(board_id)
    LEFT JOIN private.novaai_ad_visit_events events ON events.board_id=boards.board_id
    GROUP BY boards.board_id
  )
  SELECT jsonb_build_object(
    'total_visits',coalesce((SELECT sum(visit_count) FROM campaign_visit_counts),0),
    'campaigns_generating_visits',(SELECT count(*) FROM campaign_visit_counts WHERE visit_count>0),
    'most_visited_campaign',(SELECT jsonb_build_object('campaign_code',campaign_code,'title',title,'visit_count',visit_count) FROM campaign_rows WHERE visit_count>0 ORDER BY visit_count DESC,campaign_code ASC LIMIT 1),
    'best_performing_board',(SELECT jsonb_build_object('board_id',board_id,'visit_count',visit_count) FROM board_rows WHERE visit_count>0 ORDER BY visit_count DESC,board_id ASC LIMIT 1),
    'last_visit_at',(SELECT max(last_visit_at) FROM campaign_visit_counts),
    'campaigns',coalesce((SELECT jsonb_agg(jsonb_build_object('campaign_code',campaign_code,'title',title,'share_count',share_count,'visit_count',visit_count,'last_visit_at',last_visit_at) ORDER BY visit_count DESC,campaign_code ASC) FROM campaign_rows),'[]'::jsonb),
    'boards',coalesce((SELECT jsonb_agg(jsonb_build_object('board_id',board_id,'visit_count',visit_count) ORDER BY visit_count DESC,board_id ASC) FROM board_rows),'[]'::jsonb)
  ) INTO result;

  RETURN result;
END;
$function$;
