-- subscription lifecycle: plan changes the owner scheduled now happen on time and are billed correctly,
-- and owners get the renewal reminders they could already switch on.

begin;

-- ---------------------------------------------------------------- what an owner may schedule

-- owners write scheduled_tier_id directly, and the renewal invoice is priced from it
create or replace function public.check_scheduled_tier()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') = 'authenticated'
     and new.scheduled_tier_id is not null
     and not exists (select 1 from public.subscription_tiers t where t.id = new.scheduled_tier_id and t.active) then
    raise exception 'PLAN_UNAVAILABLE';
  end if;
  return new;
end;
$$;

revoke all on function public.check_scheduled_tier() from public, anon, authenticated;

drop trigger if exists check_scheduled_tier on public.subscriptions;
create trigger check_scheduled_tier
  before update of scheduled_tier_id on public.subscriptions
  for each row when (old.scheduled_tier_id is distinct from new.scheduled_tier_id)
  execute function public.check_scheduled_tier();

-- ---------------------------------------------------------------- invoices follow the plan

-- a plan changed after the coming invoice went out: replace it, as long as nothing was paid or sent for it
create or replace function public.reprice_open_invoice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tier uuid := coalesce(new.scheduled_tier_id, new.tier_id);
  v_invoice public.subscription_invoices%rowtype;
begin
  if new.cancel_at_period_end then return new; end if;

  for v_invoice in
    select * from public.subscription_invoices i
     where i.subscription_id = new.id
       and i.status = 'unpaid' and i.amount_paid_cents = 0 and i.due_at > now()
       and i.tier_id is distinct from v_tier
       and (
         (i.invoice_kind = 'renewal' and i.billing_period_start >= new.current_period_end)
         or (i.invoice_kind = 'activation' and new.status = 'trialing')
       )
       and not exists (
         select 1 from public.subscription_payment_submissions p
          where p.invoice_id = i.id and p.status = 'pending_verification'
       )
     for update
  loop
    update public.subscription_invoices set status = 'void', void_reason = 'The plan changed.' where id = v_invoice.id;
    perform public.issue_invoice(new.tenant_id, v_invoice.invoice_kind, v_tier,
      v_invoice.billing_period_start, v_invoice.billing_period_end, v_invoice.due_at);
  end loop;
  return new;
end;
$$;

revoke all on function public.reprice_open_invoice() from public, anon, authenticated;

drop trigger if exists reprice_open_invoice on public.subscriptions;
create trigger reprice_open_invoice
  after update of tier_id, scheduled_tier_id on public.subscriptions
  for each row when (old.tier_id is distinct from new.tier_id or old.scheduled_tier_id is distinct from new.scheduled_tier_id)
  execute function public.reprice_open_invoice();

-- ---------------------------------------------------------------- scheduled changes

-- administrator changes, and downgrades the owner scheduled. an owner's upgrade is never applied here:
-- it starts when it is paid, so the owner's columns cannot be used to get a bigger plan
create or replace function public.apply_due_plan_changes()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub record;
  v_new public.subscription_tiers%rowtype;
  v_old text;
  v_app_id uuid;
  v_business text;
  v_count integer := 0;
begin
  for v_sub in
    select s.id, s.tenant_id, s.tier_id, s.admin_scheduled_tier_id as target
      from public.subscriptions s
     where s.admin_scheduled_tier_id is not null
       and s.admin_scheduled_at <= now()
       and s.status in ('trialing', 'active', 'past_due')
     for update skip locked
  loop
    select * into v_new from public.subscription_tiers where id = v_sub.target;
    select name into v_old from public.subscription_tiers where id = v_sub.tier_id;

    update public.subscriptions
       set tier_id = v_new.id,
           admin_scheduled_tier_id = null, admin_scheduled_at = null,
           -- a different change the owner asked for since then stays for the next renewal
           scheduled_tier_id = case when scheduled_tier_id = v_new.id then null else scheduled_tier_id end,
           scheduled_change_effective_at = case when scheduled_tier_id = v_new.id then null else scheduled_change_effective_at end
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

  for v_sub in
    select s.id, s.tenant_id, s.tier_id, s.scheduled_tier_id as target
      from public.subscriptions s
      join public.subscription_tiers wanted on wanted.id = s.scheduled_tier_id
      join public.subscription_tiers held on held.id = s.tier_id
     where s.admin_scheduled_tier_id is null
       and s.status in ('active', 'past_due')
       and not s.cancel_at_period_end
       and s.current_period_end <= now()
       and wanted.price_cents <= held.price_cents
     for update of s skip locked
  loop
    select * into v_new from public.subscription_tiers where id = v_sub.target;
    select name into v_old from public.subscription_tiers where id = v_sub.tier_id;

    update public.subscriptions
       set tier_id = v_new.id, scheduled_tier_id = null, scheduled_change_effective_at = null
     where id = v_sub.id;
    continue when v_new.id = v_sub.tier_id;

    update public.account_applications set plan_code = v_new.code
     where tenant_id = v_sub.tenant_id and status in ('approved', 'suspended')
     returning id into v_app_id;
    select business_name into v_business from public.application_businesses where application_id = v_app_id;

    insert into public.admin_activity_log
      (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
    values (
      v_app_id, coalesce(v_business, 'Business'), 'System', null,
      'Plan changed', 'pricing', coalesce(v_old, ''), v_new.name, 'The owner''s scheduled change reached its renewal date.'
    );
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- paying a downgrade early no longer takes the bigger plan away before the paid period is over
create or replace function public.verify_payment(
  p_submission_id uuid, p_amount_cents integer, p_actor_id uuid, p_actor_name text
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_proof public.subscription_payment_submissions%rowtype;
  v_invoice public.subscription_invoices%rowtype;
  v_amount integer;
  v_paid integer;
  v_full boolean;
  v_later boolean;
begin
  select * into v_proof from public.subscription_payment_submissions where id = p_submission_id for update;
  if not found then raise exception 'SUBMISSION_NOT_FOUND'; end if;
  if v_proof.status <> 'pending_verification' then raise exception 'NOT_PENDING'; end if;

  select * into v_invoice from public.subscription_invoices where id = v_proof.invoice_id for update;
  if v_invoice.status = 'void' then raise exception 'INVOICE_VOID'; end if;
  if v_invoice.status = 'paid' then raise exception 'ALREADY_PAID'; end if;

  v_amount := coalesce(p_amount_cents, v_proof.amount_cents);
  if v_amount < 1 or v_amount > greatest(v_invoice.total_cents - v_invoice.amount_paid_cents, 0) then raise exception 'AMOUNT_INVALID'; end if;
  v_paid := v_invoice.amount_paid_cents + v_amount;
  v_full := v_paid >= v_invoice.total_cents;

  update public.subscription_payment_submissions
     set status = 'verified', reviewed_by = p_actor_id, reviewed_at = now(), verified_amount_cents = v_amount
   where id = v_proof.id;
  update public.subscription_invoices
     set amount_paid_cents = v_paid,
         status = case when v_full then 'paid' else v_invoice.status end,
         paid_at = case when v_full then now() else null end
   where id = v_invoice.id;

  if v_full and v_invoice.subscription_id is not null then
    v_later := v_invoice.invoice_kind in ('renewal', 'activation')
      and v_invoice.billing_period_start > now()
      and exists (
        select 1
          from public.subscriptions s
          join public.subscription_tiers held on held.id = s.tier_id
          join public.subscription_tiers bought on bought.id = v_invoice.tier_id
         where s.id = v_invoice.subscription_id and bought.price_cents < held.price_cents
      );

    update public.subscriptions s
       set tier_id = case when v_later then s.tier_id else coalesce(v_invoice.tier_id, s.tier_id) end,
           status = 'active',
           current_period_start = case when v_invoice.billing_period_end > s.current_period_end then v_invoice.billing_period_start else s.current_period_start end,
           current_period_end = greatest(s.current_period_end, v_invoice.billing_period_end),
           trial_conversion_scheduled = false,
           cancel_at_period_end = case when v_invoice.invoice_kind = 'reactivation' then false else s.cancel_at_period_end end,
           cancellation_reason = case when v_invoice.invoice_kind = 'reactivation' then null else s.cancellation_reason end,
           cancelled_at = case when v_invoice.invoice_kind = 'reactivation' then null else s.cancelled_at end,
           reactivation_requested_at = null,
           admin_scheduled_tier_id = case when v_later then v_invoice.tier_id else s.admin_scheduled_tier_id end,
           admin_scheduled_at = case when v_later then v_invoice.billing_period_start else s.admin_scheduled_at end,
           scheduled_tier_id = case
             when v_later then v_invoice.tier_id
             when s.scheduled_tier_id = v_invoice.tier_id then null
             else s.scheduled_tier_id
           end,
           scheduled_change_effective_at = case
             when v_later then v_invoice.billing_period_start
             when s.scheduled_tier_id = v_invoice.tier_id then null
             else s.scheduled_change_effective_at
           end
     where s.id = v_invoice.subscription_id;

    if not v_later then
      update public.account_applications a set plan_code = t.code
        from public.subscription_tiers t
       where t.id = v_invoice.tier_id and a.tenant_id = v_invoice.tenant_id and a.status in ('approved', 'suspended');
    end if;
    perform public.refresh_billing(v_invoice.tenant_id, p_actor_id, p_actor_name);
  end if;

  perform public.log_billing(
    v_invoice.tenant_id, p_actor_id, p_actor_name,
    case when v_full then 'Payment verified' else 'Partial payment verified' end,
    v_invoice.invoice_number || ' · ' || to_char(v_invoice.amount_paid_cents / 100.0, 'FM999,999,990.00') || ' paid',
    v_invoice.invoice_number || ' · ' || to_char(v_paid / 100.0, 'FM999,999,990.00') || ' paid',
    'Bank transfer ' || v_proof.bank_transfer_reference || ' confirmed.'
  );
  return jsonb_build_object('invoice_number', v_invoice.invoice_number, 'paid_in_full', v_full, 'tenant_id', v_invoice.tenant_id);
end;
$$;

-- the same steps as before, except a trial's first invoice now uses the plan the owner picked
create or replace function public.run_billing_steps()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_overdue integer;
  v_issued integer := 0;
  v_cancelled integer := 0;
  v_expired integer := 0;
  v_restricted integer := 0;
  v_tenant uuid;
  v_reason text;
begin
  -- 1. unpaid invoices past their due date
  update public.subscription_invoices set status = 'overdue' where status = 'unpaid' and due_at < now();
  get diagnostics v_overdue = row_count;

  -- 2. renewals a week ahead, due when the period ends. a plan change the owner scheduled starts with that invoice
  for v_sub in
    select * from public.subscriptions
     where status in ('active', 'past_due') and not cancel_at_period_end
       and current_period_end <= now() + interval '7 days'
       and exists (select 1 from public.account_applications a where a.tenant_id = subscriptions.tenant_id and a.status in ('approved', 'suspended'))
     for update skip locked
  loop
    continue when exists (
      select 1 from public.subscription_invoices
       where subscription_id = v_sub.id and invoice_kind = 'renewal' and status <> 'void' and billing_period_start >= v_sub.current_period_end
    );
    perform public.issue_invoice(v_sub.tenant_id, 'renewal', coalesce(v_sub.scheduled_tier_id, v_sub.tier_id),
      v_sub.current_period_end, public.next_period_end(v_sub.current_period_end), v_sub.current_period_end);
    v_issued := v_issued + 1;
  end loop;

  -- 3. trials that will convert get their first invoice a week ahead
  for v_sub in
    select * from public.subscriptions
     where status = 'trialing' and trial_conversion_scheduled and trial_ends_at <= now() + interval '7 days'
       and exists (select 1 from public.account_applications a where a.tenant_id = subscriptions.tenant_id and a.status in ('approved', 'suspended'))
     for update skip locked
  loop
    continue when exists (
      select 1 from public.subscription_invoices where subscription_id = v_sub.id and invoice_kind = 'activation' and status <> 'void'
    );
    perform public.issue_invoice(v_sub.tenant_id, 'activation', coalesce(v_sub.scheduled_tier_id, v_sub.tier_id),
      v_sub.trial_ends_at, public.next_period_end(v_sub.trial_ends_at), v_sub.trial_ends_at);
    v_issued := v_issued + 1;
  end loop;

  -- 4. trials that ended: waiting for payment if the owner chose to continue, otherwise over
  update public.subscriptions set status = 'past_due'
   where status = 'trialing' and trial_ends_at <= now() and trial_conversion_scheduled;
  update public.subscriptions set status = 'expired'
   where status = 'trialing' and trial_ends_at <= now() and not trial_conversion_scheduled;
  get diagnostics v_expired = row_count;

  -- 5. cancellations take effect when the paid period ends
  update public.subscription_invoices i set status = 'void', void_reason = 'The subscription was cancelled.'
   where i.status in ('unpaid', 'overdue') and i.amount_paid_cents = 0 and i.invoice_kind = 'renewal'
     and i.subscription_id in (select id from public.subscriptions where status in ('active', 'past_due') and cancel_at_period_end and current_period_end <= now());
  update public.subscriptions set status = 'cancelled', cancelled_at = coalesce(cancelled_at, now())
   where status in ('active', 'past_due') and cancel_at_period_end and current_period_end <= now();
  get diagnostics v_cancelled = row_count;

  -- 6. past due while something is overdue
  update public.subscriptions s set status = 'past_due'
   where s.status = 'active'
     and exists (select 1 from public.subscription_invoices i where i.tenant_id = s.tenant_id and i.status = 'overdue');

  -- 7. restriction: a cancelled plan at its end, the rest a week after they were due
  for v_tenant, v_reason in
    select distinct on (s.tenant_id) s.tenant_id,
      case
        when s.status = 'cancelled' then 'The subscription ended.'
        when s.status = 'expired' then 'The free trial ended without a plan, a week ago.'
        else 'An invoice has been unpaid for over a week.'
      end
    from public.subscriptions s
    join public.account_applications a on a.tenant_id = s.tenant_id and a.status = 'approved'
    where s.billing_restricted_at is null
      and (s.restriction_hold_until is null or s.restriction_hold_until < now())
      and (
        s.status = 'cancelled'
        or (s.status = 'expired' and s.trial_ends_at + interval '7 days' < now())
        or exists (select 1 from public.subscription_invoices i where i.tenant_id = s.tenant_id and i.status in ('unpaid', 'overdue') and i.due_at + interval '7 days' < now())
      )
    order by s.tenant_id, s.created_at desc
  loop
    if public.restrict_for_billing(v_tenant, v_reason) then v_restricted := v_restricted + 1; end if;
  end loop;

  return jsonb_build_object('overdue', v_overdue, 'issued', v_issued, 'expired', v_expired, 'cancelled', v_cancelled, 'restricted', v_restricted);
end;
$$;

-- ---------------------------------------------------------------- mail

alter table public.mail_outbox drop constraint if exists mail_outbox_kind_check;
alter table public.mail_outbox add constraint mail_outbox_kind_check check (kind in (
  'invoice_issued', 'payment_verified', 'payment_rejected',
  'restriction_warning', 'account_restricted', 'account_restored', 'plan_price', 'renewal_reminder'
));

-- the billing email, and the copy the owner added under invoice delivery
create or replace function public.enqueue_billing_mail(
  p_tenant_id uuid, p_kind text, p_key text, p_payload jsonb, p_email text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_queued boolean;
  v_copy text;
begin
  v_queued := public.enqueue_mail(p_tenant_id, p_kind, p_key, p_payload, p_email);
  select nullif(btrim(b.cc_email), '') into v_copy from public.tenant_billing_profiles b where b.tenant_id = p_tenant_id;
  if v_copy is not null and lower(v_copy) is distinct from lower(btrim(coalesce(p_email, ''))) then
    perform public.enqueue_mail(p_tenant_id, p_kind, p_key || ':copy', p_payload, v_copy);
  end if;
  return v_queued;
end;
$$;

revoke all on function public.enqueue_billing_mail(uuid, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.enqueue_billing_mail(uuid, text, text, jsonb, text) to service_role;

create or replace function public.queue_invoice_mail()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.enqueue_billing_mail(
    new.tenant_id, 'invoice_issued', 'invoice_issued:' || new.id,
    jsonb_build_object('invoice_number', new.invoice_number, 'kind', new.invoice_kind, 'plan', new.tier_name,
                       'total_cents', new.total_cents, 'due_at', new.due_at),
    new.billed_to_email
  );
  return new;
end;
$$;

-- one reminder for each of the owner's reminder days. a day that had already passed when the invoice
-- went out is skipped, because the invoice email said it then
create or replace function public.queue_renewal_reminders()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invoice record;
  v_days integer;
  v_count integer := 0;
begin
  for v_invoice in
    select i.id, i.tenant_id, i.invoice_number, i.tier_name, i.total_cents, i.amount_paid_cents,
           i.issued_at, i.due_at, i.billed_to_email, s.renewal_reminder_days
      from public.subscription_invoices i
      join public.subscriptions s on s.id = i.subscription_id
     where i.status = 'unpaid' and i.invoice_kind in ('renewal', 'activation') and i.due_at > now()
       and s.renewal_reminders_enabled and not s.cancel_at_period_end and s.billing_restricted_at is null
       and not exists (
         select 1 from public.subscription_payment_submissions p
          where p.invoice_id = i.id and p.status = 'pending_verification'
       )
  loop
    -- only the nearest one, so a job that was off for a while does not send them all at once
    select min(d) into v_days from unnest(v_invoice.renewal_reminder_days) as d
     where d > 0 and v_invoice.due_at - make_interval(days => d) <= now();
    continue when v_days is null or v_invoice.issued_at >= v_invoice.due_at - make_interval(days => v_days);

    if public.enqueue_billing_mail(
      v_invoice.tenant_id, 'renewal_reminder', 'renewal_reminder:' || v_invoice.id || ':' || v_days,
      jsonb_build_object('invoice_number', v_invoice.invoice_number, 'plan', v_invoice.tier_name,
                         'balance_cents', greatest(v_invoice.total_cents - v_invoice.amount_paid_cents, 0),
                         'due_at', v_invoice.due_at),
      v_invoice.billed_to_email
    ) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.queue_renewal_reminders() from public, anon, authenticated;
grant execute on function public.queue_renewal_reminders() to service_role;

create or replace function public.run_billing()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return public.run_billing_steps()
    || jsonb_build_object('warned', public.queue_restriction_warnings(), 'reminded', public.queue_renewal_reminders());
end;
$$;

commit;

notify pgrst, 'reload schema';
