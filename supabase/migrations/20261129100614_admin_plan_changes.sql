-- ============================================================
-- Fides: admin plan changes
--
-- Upgrades and changes during the trial apply at once. A downgrade of a paid
-- period waits for the renewal date, and an hourly job applies it.
--
-- The job reads its own columns: owners can write scheduled_tier_id, so acting
-- on that would let them give themselves a plan.
-- ============================================================

begin;

alter table public.subscriptions
  add column if not exists admin_scheduled_tier_id uuid references public.subscription_tiers (id) on delete set null,
  add column if not exists admin_scheduled_at timestamptz;

-- returns 'applied', 'scheduled' or 'cancelled' (a pending downgrade was withdrawn)
create or replace function public.change_tenant_plan(
  p_application_id uuid,
  p_tier_code text,
  p_actor_id uuid,
  p_actor_name text,
  p_reason text
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_app public.account_applications%rowtype;
  v_new public.subscription_tiers%rowtype;
  v_current public.subscription_tiers%rowtype;
  v_sub public.subscriptions%rowtype;
  v_business text;
  v_result text;
  v_action text;
  v_after text;
begin
  select * into v_app from public.account_applications where id = p_application_id for update;
  if not found then
    raise exception 'APPLICATION_NOT_FOUND';
  end if;
  if v_app.status not in ('approved', 'suspended') or v_app.tenant_id is null then
    raise exception 'NOT_A_TENANT';
  end if;

  select * into v_new from public.subscription_tiers where code = p_tier_code and active;
  if not found then
    raise exception 'PLAN_UNAVAILABLE';
  end if;

  select * into v_sub from public.subscriptions
   where tenant_id = v_app.tenant_id and status in ('trialing', 'active', 'past_due')
   order by created_at desc limit 1
   for update;

  select * into v_current from public.subscription_tiers
   where id = v_sub.tier_id or (v_sub.id is null and code = v_app.plan_code);

  if v_new.id = v_current.id then
    if v_sub.admin_scheduled_tier_id is null then
      raise exception 'PLAN_UNCHANGED';
    end if;
    update public.subscriptions
       set admin_scheduled_tier_id = null, admin_scheduled_at = null,
           scheduled_tier_id = null, scheduled_change_effective_at = null
     where id = v_sub.id;
    v_result := 'cancelled';
    v_action := 'Scheduled plan change cancelled';
    v_after := v_current.name;
  elsif v_sub.id is not null
        and v_sub.status <> 'trialing'
        and v_new.price_cents < v_current.price_cents
        and v_sub.current_period_end > now() then
    update public.subscriptions
       set admin_scheduled_tier_id = v_new.id, admin_scheduled_at = v_sub.current_period_end,
           scheduled_tier_id = v_new.id, scheduled_change_effective_at = v_sub.current_period_end
     where id = v_sub.id;
    v_result := 'scheduled';
    v_action := 'Plan change scheduled';
    v_after := v_new.name;
  else
    update public.subscriptions
       set tier_id = v_new.id,
           admin_scheduled_tier_id = null, admin_scheduled_at = null,
           scheduled_tier_id = null, scheduled_change_effective_at = null
     where id = v_sub.id;
    update public.account_applications set plan_code = v_new.code where id = v_app.id;
    v_result := 'applied';
    v_action := 'Plan changed';
    v_after := v_new.name;
  end if;

  select business_name into v_business from public.application_businesses where application_id = v_app.id;
  insert into public.admin_activity_log
    (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  values (
    v_app.id, coalesce(v_business, v_app.full_name), p_actor_name, p_actor_id,
    v_action, 'pricing', coalesce(v_current.name, v_app.plan_code), v_after, p_reason
  );

  return v_result;
end;
$$;

create or replace function public.apply_due_plan_changes()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_new public.subscription_tiers%rowtype;
  v_old text;
  v_app_id uuid;
  v_business text;
  v_count integer := 0;
begin
  for v_sub in
    select * from public.subscriptions
     where admin_scheduled_tier_id is not null
       and admin_scheduled_at <= now()
       and status in ('trialing', 'active', 'past_due')
     for update skip locked
  loop
    select * into v_new from public.subscription_tiers where id = v_sub.admin_scheduled_tier_id;
    select name into v_old from public.subscription_tiers where id = v_sub.tier_id;

    update public.subscriptions
       set tier_id = v_new.id,
           admin_scheduled_tier_id = null, admin_scheduled_at = null,
           scheduled_tier_id = null, scheduled_change_effective_at = null
     where id = v_sub.id;

    update public.account_applications set plan_code = v_new.code
     where tenant_id = v_sub.tenant_id and status in ('approved', 'suspended')
     returning id into v_app_id;
    select business_name into v_business from public.application_businesses where application_id = v_app_id;

    insert into public.admin_activity_log
      (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
    values (
      v_app_id, coalesce(v_business, 'Business'), 'System', null,
      'Plan changed', 'pricing', coalesce(v_old, ''), v_new.name, 'Scheduled change reached its renewal date.'
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.change_tenant_plan(uuid, text, uuid, text, text) from public, anon, authenticated;
revoke all on function public.apply_due_plan_changes() from public, anon, authenticated;
grant execute on function public.change_tenant_plan(uuid, text, uuid, text, text) to service_role;
grant execute on function public.apply_due_plan_changes() to service_role;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('apply-due-plan-changes', '5 * * * *', 'select public.apply_due_plan_changes()');

commit;

notify pgrst, 'reload schema';
