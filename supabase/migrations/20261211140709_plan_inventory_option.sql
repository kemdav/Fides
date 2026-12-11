-- inventory becomes a plan option the admin plan form switches, like custom domain and commissions.
-- the pricing page generates its bullet from that option, so a typed inventory bullet could disagree with it
begin;

drop function if exists public.save_plan(text, text, text, integer, text, text, text[], integer, integer, integer, boolean, boolean, uuid, text);

-- one transaction for the plan, its limits and the log entry
create function public.save_plan(
  p_code text,
  p_new_code text,
  p_name text,
  p_price_cents integer,
  p_eyebrow text,
  p_description text,
  p_features text[],
  p_staff_limit integer,
  p_branch_limit integer,
  p_appointment_limit integer,
  p_custom_domain boolean,
  p_commissions boolean,
  p_inventory boolean,
  p_actor_id uuid,
  p_actor_name text
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tier public.subscription_tiers%rowtype;
  v_before text := 'None';
  v_old_price integer;
begin
  if exists (
    select 1 from public.subscription_tiers
    where lower(name) = lower(p_name) and code is distinct from p_code
  ) then raise exception 'NAME_TAKEN'; end if;

  if p_code is null then
    if exists (select 1 from public.subscription_tiers where code = p_new_code) then raise exception 'NAME_TAKEN'; end if;
    insert into public.subscription_tiers (code, name, eyebrow, description, features, price_cents, billing_interval, active, sort_order)
    values (p_new_code, p_name, p_eyebrow, p_description, p_features, p_price_cents, 'month', true,
      (select coalesce(max(sort_order), 0) + 1 from public.subscription_tiers))
    returning * into v_tier;
  else
    select * into v_tier from public.subscription_tiers where code = p_code for update;
    if not found then raise exception 'PLAN_NOT_FOUND'; end if;
    v_old_price := v_tier.price_cents;
    v_before := v_tier.name || ' · ₱' || trim_scale(v_tier.price_cents / 100.0);
    update public.subscription_tiers
    set name = p_name, eyebrow = p_eyebrow, description = p_description, features = p_features, price_cents = p_price_cents
    where id = v_tier.id
    returning * into v_tier;
  end if;

  insert into public.tier_features (tier_id, feature_key, enabled, limit_value)
  values
    (v_tier.id, 'booking_website', true, null),
    (v_tier.id, 'appointment_management', true, null),
    (v_tier.id, 'customer_registry', true, null),
    (v_tier.id, 'staff_accounts', true, p_staff_limit),
    (v_tier.id, 'branches', true, p_branch_limit),
    (v_tier.id, 'appointments_per_month', true, p_appointment_limit),
    (v_tier.id, 'multiple_branches', coalesce(p_branch_limit > 1, true), null),
    (v_tier.id, 'custom_domain_qr', p_custom_domain, null),
    (v_tier.id, 'reports_commissions', p_commissions, null),
    (v_tier.id, 'inventory', p_inventory, null)
  on conflict (tier_id, feature_key) do update
  set enabled = excluded.enabled, limit_value = excluded.limit_value;

  insert into public.admin_activity_log (business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    v_tier.name, p_actor_name, p_actor_id,
    case when p_code is null then 'Tier created' else 'Tier updated' end,
    'pricing', v_before, v_tier.name || ' · ₱' || trim_scale(p_price_cents / 100.0),
    'Staff ' || coalesce(p_staff_limit::text, 'unlimited')
      || ', locations ' || coalesce(p_branch_limit::text, 'unlimited')
      || ', appointments a month ' || coalesce(p_appointment_limit::text, 'unlimited')
      || ', custom domain ' || case when p_custom_domain then 'on' else 'off' end
      || ', commission reports ' || case when p_commissions then 'on' else 'off' end
      || ', inventory ' || case when p_inventory then 'on' else 'off' end || '.'
  );

  return jsonb_build_object('code', v_tier.code, 'old_price_cents', v_old_price);
end;
$$;

revoke all on function public.save_plan(text, text, text, integer, text, text, text[], integer, integer, integer, boolean, boolean, boolean, uuid, text) from public, anon, authenticated;
grant execute on function public.save_plan(text, text, text, integer, text, text, text[], integer, integer, integer, boolean, boolean, boolean, uuid, text) to service_role;

-- plans created after the inventory migration have no row yet: off until an admin switches it on
insert into public.tier_features (tier_id, feature_key, enabled, limit_value)
select t.id, 'inventory', false, null
from public.subscription_tiers t
on conflict (tier_id, feature_key) do nothing;

-- the generated "Inventory tracking" line replaces the typed bullet
update public.subscription_tiers
set features = array(select f from unnest(features) as f where f !~* '\minventory\M')
where exists (select 1 from unnest(features) as f where f ~* '\minventory\M');

commit;
