-- billing: the server issues invoices, an administrator verifies payments, and an hourly job keeps
-- subscriptions moving (overdue, renewals, trial end, cancellation, restriction).
-- everything here is for the server only: browsers cannot call it.

begin;

-- ---------------------------------------------------------------- schema

alter table public.subscriptions
  add column if not exists billing_restricted_at timestamptz,
  add column if not exists restriction_hold_until timestamptz;

comment on column public.subscriptions.billing_restricted_at is
  'set when billing suspended the business, so only a payment (or an administrator) lifts it';
comment on column public.subscriptions.restriction_hold_until is
  'no automatic restriction before this time. set when an administrator reactivates by hand';

alter table public.subscription_payment_submissions
  add column if not exists reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz,
  add column if not exists verified_amount_cents integer check (verified_amount_cents is null or verified_amount_cents > 0);

alter table public.subscription_invoices
  add column if not exists void_reason text;

alter table public.admin_activity_log drop constraint if exists admin_activity_log_category_check;
alter table public.admin_activity_log
  add constraint admin_activity_log_category_check check (category in ('verification', 'account', 'pricing', 'billing'));

-- one renewal or activation invoice per period, however many times the job runs
create unique index if not exists subscription_invoices_period_once
  on public.subscription_invoices (subscription_id, billing_period_start, invoice_kind)
  where status <> 'void' and invoice_kind in ('renewal', 'activation');

create index if not exists subscription_invoices_open_idx
  on public.subscription_invoices (due_at) where status in ('unpaid', 'overdue');

create index if not exists subscription_payment_submissions_pending_idx
  on public.subscription_payment_submissions (submitted_at) where status = 'pending_verification';

-- ---------------------------------------------------------------- invoices come from the server

-- owners used to insert their own invoices (and so chose the amount)
drop policy if exists subscription_invoices_owner_insert on public.subscription_invoices;

create or replace function public.next_invoice_number()
returns text
language sql
security invoker
set search_path = ''
as $$
  select 'INV-' || to_char(now() at time zone 'Asia/Manila', 'YYYY') || '-' || lpad(nextval('public.subscription_invoice_seq')::text, 5, '0');
$$;

create or replace function public.next_period_end(p_from timestamptz)
returns timestamptz
language sql
immutable
set search_path = ''
as $$
  select ((p_from at time zone 'Asia/Manila') + interval '1 month') at time zone 'Asia/Manila';
$$;

-- an invoice for the business's plan. prices include the 12% value added tax
create or replace function public.issue_invoice(
  p_tenant_id uuid,
  p_kind text,
  p_tier_id uuid,
  p_start timestamptz,
  p_end timestamptz,
  p_due timestamptz
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_tier public.subscription_tiers%rowtype;
  v_profile public.tenant_billing_profiles%rowtype;
  v_name text;
  v_email text;
  v_address text;
  v_subtotal integer;
  v_id uuid;
begin
  select * into v_sub from public.subscriptions where tenant_id = p_tenant_id order by created_at desc limit 1;
  if not found then raise exception 'NO_SUBSCRIPTION'; end if;
  select * into v_tier from public.subscription_tiers where id = coalesce(p_tier_id, v_sub.tier_id);
  select * into v_profile from public.tenant_billing_profiles where tenant_id = p_tenant_id;

  select coalesce(b.business_name, a.full_name), a.email into v_name, v_email
  from public.account_applications a
  left join public.application_businesses b on b.application_id = a.id
  where a.tenant_id = p_tenant_id and a.status in ('approved', 'suspended')
  limit 1;

  v_address := btrim(concat_ws(', ', nullif(btrim(v_profile.street_barangay), ''), nullif(btrim(v_profile.city), ''), nullif(btrim(v_profile.province), '')));
  if coalesce(btrim(v_profile.postal_code), '') <> '' then v_address := btrim(v_address || ' ' || btrim(v_profile.postal_code)); end if;
  v_subtotal := round(v_tier.price_cents / 1.12)::integer;

  insert into public.subscription_invoices (
    tenant_id, subscription_id, tier_id, invoice_number, invoice_kind, tier_name,
    billing_period_start, billing_period_end, issued_at, due_at,
    subtotal_cents, vat_cents, total_cents, amount_paid_cents, status,
    billed_to_name, billed_to_address, billed_to_tin, billed_to_branch, billed_to_email
  ) values (
    p_tenant_id, v_sub.id, v_tier.id, public.next_invoice_number(), p_kind, v_tier.name,
    p_start, p_end, now(), p_due,
    v_subtotal, v_tier.price_cents - v_subtotal, v_tier.price_cents, 0, 'unpaid',
    coalesce(v_profile.billing_name, v_name), coalesce(v_address, ''), v_profile.tin, coalesce(v_profile.branch_code, '000'),
    coalesce(v_profile.billing_email, v_email)
  ) returning id into v_id;
  return v_id;
end;
$$;

-- an owner asking to come back after the plan ended. one open request at a time
create or replace function public.request_reactivation(p_tenant_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_invoice public.subscription_invoices%rowtype;
  v_id uuid;
begin
  select * into v_sub from public.subscriptions where tenant_id = p_tenant_id order by created_at desc limit 1 for update;
  if not found then raise exception 'NO_SUBSCRIPTION'; end if;
  if v_sub.status not in ('cancelled', 'expired') then raise exception 'NOT_ENDED'; end if;

  select * into v_invoice from public.subscription_invoices
  where tenant_id = p_tenant_id and invoice_kind = 'reactivation' and status in ('unpaid', 'overdue')
  order by issued_at desc limit 1;
  if found then
    return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number);
  end if;

  v_id := public.issue_invoice(p_tenant_id, 'reactivation', v_sub.tier_id, now(), public.next_period_end(now()), now() + interval '7 days');
  update public.subscriptions set reactivation_requested_at = now() where id = v_sub.id;
  select * into v_invoice from public.subscription_invoices where id = v_id;
  return jsonb_build_object('invoice_id', v_invoice.id, 'invoice_number', v_invoice.invoice_number);
end;
$$;

-- ---------------------------------------------------------------- what owners may submit

create or replace function public.check_payment_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.subscription_invoices%rowtype;
begin
  select * into v_invoice from public.subscription_invoices where id = new.invoice_id;
  if not found or v_invoice.tenant_id <> new.tenant_id then raise exception 'INVOICE_NOT_FOUND'; end if;
  if v_invoice.status not in ('unpaid', 'overdue') then raise exception 'INVOICE_CLOSED'; end if;
  if new.amount_cents > greatest(v_invoice.total_cents - v_invoice.amount_paid_cents, 0) then raise exception 'AMOUNT_TOO_HIGH'; end if;
  if exists (
    select 1 from public.subscription_payment_submissions
    where invoice_id = new.invoice_id and status = 'pending_verification'
  ) then raise exception 'PROOF_PENDING'; end if;
  return new;
end;
$$;

drop trigger if exists check_payment_submission on public.subscription_payment_submissions;
create trigger check_payment_submission
  before insert on public.subscription_payment_submissions
  for each row execute function public.check_payment_submission();

-- ---------------------------------------------------------------- decisions

create or replace function public.log_billing(
  p_tenant_id uuid, p_actor_id uuid, p_actor_name text, p_action text, p_before text, p_after text, p_reason text
) returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.admin_activity_log (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
  select a.id, coalesce(b.business_name, a.full_name), p_actor_name, p_actor_id, p_action, 'billing', p_before, p_after, p_reason
  from public.account_applications a
  left join public.application_businesses b on b.application_id = a.id
  where a.tenant_id = p_tenant_id and a.status in ('approved', 'suspended')
  limit 1;
$$;

-- business suspended for billing reasons: only a payment (or an administrator) lifts it
create or replace function public.restrict_for_billing(p_tenant_id uuid, p_reason text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_app uuid;
begin
  select id into v_app from public.account_applications where tenant_id = p_tenant_id and status = 'approved';
  if v_app is null then return false; end if;
  perform public.set_account_access(array[v_app], true, null, 'System', p_reason);
  update public.subscriptions set billing_restricted_at = now()
  where id = (select id from public.subscriptions where tenant_id = p_tenant_id order by created_at desc limit 1);
  return true;
end;
$$;

-- lifts a billing restriction once nothing is overdue by more than the grace and the plan runs
create or replace function public.lift_billing_restriction(p_tenant_id uuid, p_actor_id uuid, p_actor_name text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub public.subscriptions%rowtype;
  v_app uuid;
begin
  select * into v_sub from public.subscriptions where tenant_id = p_tenant_id order by created_at desc limit 1 for update;
  if not found or v_sub.billing_restricted_at is null then return false; end if;
  if v_sub.status in ('cancelled', 'expired') then return false; end if;
  if exists (
    select 1 from public.subscription_invoices
    where tenant_id = p_tenant_id and status in ('unpaid', 'overdue') and due_at + interval '7 days' < now()
  ) then return false; end if;

  select id into v_app from public.account_applications where tenant_id = p_tenant_id and status = 'suspended';
  if v_app is not null then
    perform public.set_account_access(array[v_app], false, p_actor_id, p_actor_name, 'Billing is up to date');
  end if;
  update public.subscriptions set billing_restricted_at = null, restriction_hold_until = null where id = v_sub.id;
  return true;
end;
$$;

-- an administrator reactivating by hand clears the billing marker and holds off the job for a week
create or replace function public.set_account_access(
  p_application_ids uuid[], p_suspend boolean, p_actor_id uuid, p_actor_name text, p_reason text
) returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_app public.account_applications%rowtype;
  v_target public.application_status := case when p_suspend then 'suspended' else 'approved' end;
  v_name text;
  v_changed integer := 0;
begin
  if (select count(*) from public.account_applications where id = any (p_application_ids))
     <> (select count(distinct x) from unnest(p_application_ids) as x) then
    raise exception 'APPLICATION_NOT_FOUND';
  end if;

  -- locked in a fixed order so two bulk changes cannot deadlock
  for v_app in
    select * from public.account_applications where id = any (p_application_ids) order by id for update
  loop
    continue when v_app.status = v_target or v_app.status not in ('approved', 'suspended');

    update public.account_applications set status = v_target where id = v_app.id;
    if v_app.tenant_id is not null then
      update public.tenants
         set status = case when p_suspend then 'suspended'::public.tenant_status else 'active'::public.tenant_status end
       where id = v_app.tenant_id;
      if not p_suspend then
        update public.subscriptions
           set billing_restricted_at = null, restriction_hold_until = now() + interval '7 days'
         where tenant_id = v_app.tenant_id and billing_restricted_at is not null;
      end if;
    end if;

    select business_name into v_name from public.application_businesses where application_id = v_app.id;
    insert into public.admin_activity_log
      (application_id, business_name, actor, actor_id, action, category, before_value, after_value, reason)
    values (
      v_app.id, coalesce(v_name, v_app.full_name), p_actor_name, p_actor_id,
      case when p_suspend then 'Account suspended' else 'Account reactivated' end,
      'account',
      case when p_suspend then 'Active' else 'Suspended' end,
      case when p_suspend then 'Suspended' else 'Active' end,
      p_reason
    );
    v_changed := v_changed + 1;
  end loop;

  return v_changed;
end;
$$;

-- sets each subscription to past due while something is overdue, and back when nothing is
create or replace function public.refresh_billing(p_tenant_id uuid, p_actor_id uuid default null, p_actor_name text default 'System')
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.subscriptions s set status = 'past_due'
  where s.tenant_id = p_tenant_id and s.status = 'active'
    and exists (select 1 from public.subscription_invoices i where i.tenant_id = s.tenant_id and i.status = 'overdue');
  update public.subscriptions s set status = 'active'
  where s.tenant_id = p_tenant_id and s.status = 'past_due'
    and not exists (select 1 from public.subscription_invoices i where i.tenant_id = s.tenant_id and i.status = 'overdue')
    and s.current_period_end > now();
  perform public.lift_billing_restriction(p_tenant_id, p_actor_id, p_actor_name);
end;
$$;

-- the administrator confirms what arrived in the bank. a full payment pays the invoice and starts the period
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
    update public.subscriptions s
       set tier_id = coalesce(v_invoice.tier_id, s.tier_id),
           status = 'active',
           current_period_start = case when v_invoice.billing_period_end > s.current_period_end then v_invoice.billing_period_start else s.current_period_start end,
           current_period_end = greatest(s.current_period_end, v_invoice.billing_period_end),
           trial_conversion_scheduled = false,
           cancel_at_period_end = case when v_invoice.invoice_kind = 'reactivation' then false else s.cancel_at_period_end end,
           cancellation_reason = case when v_invoice.invoice_kind = 'reactivation' then null else s.cancellation_reason end,
           cancelled_at = case when v_invoice.invoice_kind = 'reactivation' then null else s.cancelled_at end,
           reactivation_requested_at = null,
           scheduled_tier_id = case when s.scheduled_tier_id = v_invoice.tier_id then null else s.scheduled_tier_id end,
           scheduled_change_effective_at = case when s.scheduled_tier_id = v_invoice.tier_id then null else s.scheduled_change_effective_at end
     where s.id = v_invoice.subscription_id;
    update public.account_applications a set plan_code = t.code
      from public.subscription_tiers t
     where t.id = v_invoice.tier_id and a.tenant_id = v_invoice.tenant_id and a.status in ('approved', 'suspended');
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

create or replace function public.reject_payment(p_submission_id uuid, p_reason text, p_actor_id uuid, p_actor_name text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_proof public.subscription_payment_submissions%rowtype;
  v_invoice public.subscription_invoices%rowtype;
begin
  select * into v_proof from public.subscription_payment_submissions where id = p_submission_id for update;
  if not found then raise exception 'SUBMISSION_NOT_FOUND'; end if;
  if v_proof.status <> 'pending_verification' then raise exception 'NOT_PENDING'; end if;
  select * into v_invoice from public.subscription_invoices where id = v_proof.invoice_id;

  update public.subscription_payment_submissions
     set status = 'rejected', reviewer_notes = p_reason, reviewed_by = p_actor_id, reviewed_at = now()
   where id = v_proof.id;
  perform public.log_billing(
    v_invoice.tenant_id, p_actor_id, p_actor_name, 'Payment rejected',
    v_invoice.invoice_number || ' · proof submitted', v_invoice.invoice_number || ' · proof rejected', p_reason
  );
  return jsonb_build_object('invoice_number', v_invoice.invoice_number, 'tenant_id', v_invoice.tenant_id);
end;
$$;

create or replace function public.void_invoice(p_invoice_id uuid, p_reason text, p_actor_id uuid, p_actor_name text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invoice public.subscription_invoices%rowtype;
begin
  select * into v_invoice from public.subscription_invoices where id = p_invoice_id for update;
  if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
  if v_invoice.status not in ('unpaid', 'overdue') then raise exception 'INVOICE_CLOSED'; end if;
  if v_invoice.amount_paid_cents > 0 then raise exception 'HAS_PAYMENTS'; end if;

  update public.subscription_invoices set status = 'void', void_reason = p_reason where id = v_invoice.id;
  update public.subscription_payment_submissions
     set status = 'rejected', reviewer_notes = 'This invoice was voided.', reviewed_by = p_actor_id, reviewed_at = now()
   where invoice_id = v_invoice.id and status = 'pending_verification';
  perform public.log_billing(v_invoice.tenant_id, p_actor_id, p_actor_name, 'Invoice voided', v_invoice.invoice_number, 'Void', p_reason);
  perform public.refresh_billing(v_invoice.tenant_id, p_actor_id, p_actor_name);
end;
$$;

create or replace function public.extend_invoice_due(p_invoice_id uuid, p_due timestamptz, p_reason text, p_actor_id uuid, p_actor_name text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invoice public.subscription_invoices%rowtype;
begin
  select * into v_invoice from public.subscription_invoices where id = p_invoice_id for update;
  if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
  if v_invoice.status not in ('unpaid', 'overdue') then raise exception 'INVOICE_CLOSED'; end if;
  if p_due <= v_invoice.due_at or p_due <= now() then raise exception 'DUE_NOT_LATER'; end if;

  update public.subscription_invoices set due_at = p_due, status = 'unpaid' where id = v_invoice.id;
  perform public.log_billing(
    v_invoice.tenant_id, p_actor_id, p_actor_name, 'Due date extended',
    v_invoice.invoice_number || ' · due ' || to_char(v_invoice.due_at at time zone 'Asia/Manila', 'Mon DD, YYYY'),
    v_invoice.invoice_number || ' · due ' || to_char(p_due at time zone 'Asia/Manila', 'Mon DD, YYYY'),
    p_reason
  );
  perform public.refresh_billing(v_invoice.tenant_id, p_actor_id, p_actor_name);
end;
$$;

-- ---------------------------------------------------------------- the hourly job

create or replace function public.run_billing()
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
    perform public.issue_invoice(v_sub.tenant_id, 'activation', v_sub.tier_id,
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

-- ---------------------------------------------------------------- the lists the administrator pages through

create view public.admin_invoice_list
with (security_invoker = true) as
select
  i.id, i.tenant_id, i.invoice_number, i.invoice_kind, i.tier_name, i.total_cents, i.amount_paid_cents, i.status,
  i.issued_at, i.due_at, i.paid_at,
  a.id as application_id,
  coalesce(b.business_name, a.full_name) as business_name,
  coalesce(o.owner_legal_name, a.full_name) as owner_name,
  a.email,
  (select count(*) from public.subscription_payment_submissions s where s.invoice_id = i.id and s.status = 'pending_verification')::integer as pending_proofs
from public.subscription_invoices i
left join public.account_applications a on a.tenant_id = i.tenant_id and a.status in ('approved', 'suspended')
left join public.application_businesses b on b.application_id = a.id
left join public.application_identities o on o.application_id = a.id;

create view public.admin_payment_queue
with (security_invoker = true) as
select
  s.id, s.tenant_id, s.invoice_id, s.bank_transfer_reference, s.transfer_date, s.amount_cents,
  s.receipt_file_name, s.receipt_storage_path is not null as has_receipt,
  s.status, s.reviewer_notes, s.submitted_at, s.reviewed_at,
  i.invoice_number, i.total_cents, i.amount_paid_cents, i.tier_name, i.invoice_kind, i.status as invoice_status,
  a.id as application_id,
  coalesce(b.business_name, a.full_name) as business_name,
  a.email
from public.subscription_payment_submissions s
join public.subscription_invoices i on i.id = s.invoice_id
left join public.account_applications a on a.tenant_id = s.tenant_id and a.status in ('approved', 'suspended')
left join public.application_businesses b on b.application_id = a.id;

-- ---------------------------------------------------------------- who may call what

revoke all on public.admin_invoice_list, public.admin_payment_queue from public, anon, authenticated;
grant select on public.admin_invoice_list, public.admin_payment_queue to service_role;

revoke all on function public.next_invoice_number() from public, anon, authenticated;
revoke all on function public.next_period_end(timestamptz) from public, anon, authenticated;
revoke all on function public.issue_invoice(uuid, text, uuid, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.request_reactivation(uuid) from public, anon, authenticated;
revoke all on function public.log_billing(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.restrict_for_billing(uuid, text) from public, anon, authenticated;
revoke all on function public.lift_billing_restriction(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.refresh_billing(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.verify_payment(uuid, integer, uuid, text) from public, anon, authenticated;
revoke all on function public.reject_payment(uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.void_invoice(uuid, text, uuid, text) from public, anon, authenticated;
revoke all on function public.extend_invoice_due(uuid, timestamptz, text, uuid, text) from public, anon, authenticated;
revoke all on function public.run_billing() from public, anon, authenticated;
revoke all on function public.check_payment_submission() from public, anon, authenticated;

grant execute on function public.next_invoice_number() to service_role;
grant execute on function public.next_period_end(timestamptz) to service_role;
grant execute on function public.issue_invoice(uuid, text, uuid, timestamptz, timestamptz, timestamptz) to service_role;
grant execute on function public.request_reactivation(uuid) to service_role;
grant execute on function public.log_billing(uuid, uuid, text, text, text, text, text) to service_role;
grant execute on function public.restrict_for_billing(uuid, text) to service_role;
grant execute on function public.lift_billing_restriction(uuid, uuid, text) to service_role;
grant execute on function public.refresh_billing(uuid, uuid, text) to service_role;
grant execute on function public.verify_payment(uuid, integer, uuid, text) to service_role;
grant execute on function public.reject_payment(uuid, text, uuid, text) to service_role;
grant execute on function public.void_invoice(uuid, text, uuid, text) to service_role;
grant execute on function public.extend_invoice_due(uuid, timestamptz, text, uuid, text) to service_role;
grant execute on function public.run_billing() to service_role;

-- the job runs as the database owner, so it needs no grant
select cron.schedule('run-billing', '10 * * * *', $job$select public.run_billing()$job$);

commit;
