-- plans an administrator can create, edit and archive, and the limits that come with them.
-- a missing or empty limit means unlimited.

begin;

-- the plan that applies to a business: its running subscription, else the plan picked at sign-up
create or replace function public.tenant_plan_id(p_tenant_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.tier_id from public.subscriptions s
      where s.tenant_id = p_tenant_id and s.status in ('trialing', 'active', 'past_due')
      order by s.created_at desc limit 1),
    (select t.id from public.account_applications a
      join public.subscription_tiers t on t.code = a.plan_code
      where a.tenant_id = p_tenant_id and a.status in ('approved', 'suspended')
      order by a.approved_at desc nulls last limit 1)
  );
$$;

create or replace function public.tenant_plan_limit(p_tenant_id uuid, p_feature text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select f.limit_value from public.tier_features f
  where f.tier_id = public.tenant_plan_id(p_tenant_id) and f.feature_key = p_feature;
$$;

-- a business with no plan on record is not locked out of anything
create or replace function public.tenant_has_feature(p_tenant_id uuid, p_feature text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.tenant_plan_id(p_tenant_id) is null then true
    else coalesce((select f.enabled from public.tier_features f
      where f.tier_id = public.tenant_plan_id(p_tenant_id) and f.feature_key = p_feature), false)
  end;
$$;

-- bookings that count towards the monthly limit: everything not cancelled in that manila month
create or replace function public.tenant_appointments_in_month(p_tenant_id uuid, p_at timestamptz default now())
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.appointments a
  where a.tenant_id = p_tenant_id
    and a.status not in ('cancelled', 'rejected', 'expired')
    and a.starts_at >= (date_trunc('month', p_at at time zone 'Asia/Manila') at time zone 'Asia/Manila')
    and a.starts_at < ((date_trunc('month', p_at at time zone 'Asia/Manila') + interval '1 month') at time zone 'Asia/Manila');
$$;

create or replace function public.tenant_can_book_online(p_tenant_id uuid, p_at timestamptz default now())
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.tenant_appointments_in_month(p_tenant_id, p_at) < public.tenant_plan_limit(p_tenant_id, 'appointments_per_month'), true);
$$;

-- the seat limit follows the same plan lookup
create or replace function public.tenant_staff_seat_limit(p_tenant_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select public.tenant_plan_limit(p_tenant_id, 'staff_accounts');
$$;

-- at the monthly limit only online booking stops. staff can still add phone bookings and walk-ins
create or replace function public.enforce_online_booking_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.source = 'online' then
    perform 1 from public.tenants where id = new.tenant_id for update;
    if not public.tenant_can_book_online(new.tenant_id, new.starts_at) then
      raise exception 'ONLINE_BOOKING_LIMIT' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_online_booking_limit on public.appointments;
create trigger enforce_online_booking_limit
  before insert on public.appointments
  for each row execute function public.enforce_online_booking_limit();

-- invitations already reserve seats. this covers staff added or switched back on directly.
-- businesses already over a new, lower limit keep their staff but cannot add more
create or replace function public.enforce_staff_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  seat_limit integer;
begin
  if not new.active or (tg_op = 'UPDATE' and old.active) then
    return new;
  end if;
  perform 1 from public.tenants where id = new.tenant_id for update;
  seat_limit := public.tenant_staff_seat_limit(new.tenant_id);
  if seat_limit is not null
    and (select count(*) from public.staff_members s where s.tenant_id = new.tenant_id and s.active and s.id <> new.id) >= seat_limit then
    raise exception 'No staff seats are available.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_staff_limit on public.staff_members;
create trigger enforce_staff_limit
  before insert or update of active on public.staff_members
  for each row execute function public.enforce_staff_limit();

-- one transaction for the plan, its limits and the log entry
create or replace function public.save_plan(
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
    (v_tier.id, 'reports_commissions', p_commissions, null)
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
      || ', commission reports ' || case when p_commissions then 'on' else 'off' end || '.'
  );

  return jsonb_build_object('code', v_tier.code, 'old_price_cents', v_old_price);
end;
$$;

-- an archived plan takes no new subscribers. businesses already on it keep it
create or replace function public.set_plan_active(p_code text, p_active boolean, p_actor_id uuid, p_actor_name text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tier public.subscription_tiers%rowtype;
begin
  -- locked together so two archives cannot both think another plan remains
  perform 1 from public.subscription_tiers for update;
  select * into v_tier from public.subscription_tiers where code = p_code;
  if not found then raise exception 'PLAN_NOT_FOUND'; end if;
  if v_tier.active = p_active then return; end if;
  if not p_active and not exists (select 1 from public.subscription_tiers where active and id <> v_tier.id) then
    raise exception 'LAST_PLAN';
  end if;

  update public.subscription_tiers set active = p_active where id = v_tier.id;
  insert into public.admin_activity_log (business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    v_tier.name, p_actor_name, p_actor_id,
    case when p_active then 'Tier restored' else 'Tier archived' end,
    'pricing',
    case when p_active then 'Archived' else 'Available' end,
    case when p_active then 'Available' else 'Archived' end,
    case when p_active then 'Offered to new subscribers again.' else 'No longer offered. Current subscribers keep it.' end
  );
end;
$$;

revoke all on function public.tenant_plan_id(uuid) from public, anon, authenticated;
revoke all on function public.tenant_plan_limit(uuid, text) from public, anon, authenticated;
revoke all on function public.tenant_has_feature(uuid, text) from public, anon, authenticated;
revoke all on function public.tenant_appointments_in_month(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.tenant_can_book_online(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.tenant_staff_seat_limit(uuid) from public, anon, authenticated;
revoke all on function public.enforce_online_booking_limit() from public, anon, authenticated;
revoke all on function public.enforce_staff_limit() from public, anon, authenticated;
revoke all on function public.save_plan(text, text, text, integer, text, text, text[], integer, integer, integer, boolean, boolean, uuid, text) from public, anon, authenticated;
revoke all on function public.set_plan_active(text, boolean, uuid, text) from public, anon, authenticated;

grant execute on function public.tenant_plan_id(uuid) to service_role;
grant execute on function public.tenant_plan_limit(uuid, text) to service_role;
grant execute on function public.tenant_has_feature(uuid, text) to service_role;
grant execute on function public.tenant_appointments_in_month(uuid, timestamptz) to service_role;
grant execute on function public.tenant_can_book_online(uuid, timestamptz) to service_role;
grant execute on function public.tenant_staff_seat_limit(uuid) to service_role;
grant execute on function public.save_plan(text, text, text, integer, text, text, text[], integer, integer, integer, boolean, boolean, uuid, text) to service_role;
grant execute on function public.set_plan_active(text, boolean, uuid, text) to service_role;

commit;
