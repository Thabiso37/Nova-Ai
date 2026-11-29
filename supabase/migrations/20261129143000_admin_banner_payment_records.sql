-- Admin-only, read-only access to seller banner advertising payment records.
-- Payment verification and activation remain exclusively in novaai-banner-payments.
create or replace function public.admin_list_novaai_banner_payments()
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $function$
begin
  if auth.uid() is null or not public.is_novaai_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'campaign_code', p.campaign_code,
        'payfast_payment_id', p.payfast_payment_id,
        'placement_slot', p.placement_slot,
        'duration_days', p.duration_days,
        'amount_zar', p.amount_zar,
        'currency', p.currency,
        'status', p.status,
        'title', p.campaign_payload->>'title',
        'description', p.campaign_payload->>'description',
        'creative_url', p.campaign_payload->>'creative_url',
        'creative_type', p.campaign_payload->>'creative_type',
        'destination_url', p.campaign_payload->>'destination_url',
        'payment_verified_at', p.payment_verified_at,
        'activated_at', p.activated_at,
        'created_at', p.created_at,
        'updated_at', p.updated_at
      )
      order by p.created_at desc
    )
    from public.novaai_banner_payments p
  ), '[]'::jsonb);
end;
$function$;

revoke all on function public.admin_list_novaai_banner_payments() from public;
revoke all on function public.admin_list_novaai_banner_payments() from anon;
grant execute on function public.admin_list_novaai_banner_payments() to authenticated;
