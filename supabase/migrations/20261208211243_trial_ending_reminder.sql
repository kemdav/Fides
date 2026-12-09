-- a trial the owner has not chosen to continue ended without a word, and the account was restricted a week later.
-- it now gets reminders on the same days, and behind the same switch, as a renewal.

begin;

alter table public.mail_outbox drop constraint if exists mail_outbox_kind_check;
alter table public.mail_outbox add constraint mail_outbox_kind_check check (kind in (
  'invoice_issued', 'payment_verified', 'payment_rejected', 'restriction_warning',
  'account_restricted', 'account_restored', 'plan_price', 'renewal_reminder', 'trial_ending'
));

create or replace function public.queue_trial_reminders()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_trial record;
  v_days integer;
  v_count integer := 0;
begin
  for v_trial in
    select s.id, s.tenant_id, s.trial_ends_at, s.renewal_reminder_days,
           coalesce(wanted.name, held.name) as plan, b.billing_email
      from public.subscriptions s
      join public.subscription_tiers held on held.id = s.tier_id
      left join public.subscription_tiers wanted on wanted.id = s.scheduled_tier_id
      left join public.tenant_billing_profiles b on b.tenant_id = s.tenant_id
     where s.status = 'trialing' and not s.trial_conversion_scheduled and s.trial_ends_at > now()
       and s.renewal_reminders_enabled and s.billing_restricted_at is null
       and exists (select 1 from public.account_applications a where a.tenant_id = s.tenant_id and a.status = 'approved')
  loop
    -- only the nearest one, so a job that was off for a while does not send them all at once
    select min(d) into v_days from unnest(v_trial.renewal_reminder_days) as d
     where d > 0 and v_trial.trial_ends_at - make_interval(days => d) <= now();
    continue when v_days is null;

    -- the end date is in the key, so a trial that is extended is reminded again
    if public.enqueue_billing_mail(
      v_trial.tenant_id, 'trial_ending',
      'trial_ending:' || v_trial.id || ':' || extract(epoch from v_trial.trial_ends_at)::bigint || ':' || v_days,
      jsonb_build_object('plan', v_trial.plan, 'ends_at', v_trial.trial_ends_at),
      v_trial.billing_email
    ) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.queue_trial_reminders() from public, anon, authenticated;
grant execute on function public.queue_trial_reminders() to service_role;

create or replace function public.run_billing()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return public.run_billing_steps() || jsonb_build_object(
    'warned', public.queue_restriction_warnings(),
    'reminded', public.queue_renewal_reminders(),
    'trial_reminded', public.queue_trial_reminders()
  );
end;
$$;

commit;

notify pgrst, 'reload schema';
