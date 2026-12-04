-- mail for billing events: the database records what must be sent and the server sends it, retrying
-- until it works. nothing here is reachable from a browser.

begin;

-- ---------------------------------------------------------------- the outbox

create table if not exists public.mail_outbox (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  kind text not null check (kind in (
    'invoice_issued', 'payment_verified', 'payment_rejected',
    'restriction_warning', 'account_restricted', 'account_restored', 'plan_price'
  )),
  dedupe_key text not null unique,
  recipient text not null,
  recipient_name text,
  business_name text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

comment on table public.mail_outbox is 'one row per email the billing events owe an owner. the server sends them and retries failures';
comment on column public.mail_outbox.dedupe_key is 'the same event never queues two emails';

create index if not exists mail_outbox_due_idx on public.mail_outbox (next_attempt_at) where status = 'pending';
create index if not exists mail_outbox_failed_idx on public.mail_outbox (created_at) where status = 'failed';

alter table public.mail_outbox enable row level security;
revoke all on public.mail_outbox from public, anon, authenticated;
grant select, update on public.mail_outbox to service_role;

-- ---------------------------------------------------------------- queueing

-- who gets the mail: the owner who applied for the business
create or replace function public.enqueue_mail(
  p_tenant_id uuid, p_kind text, p_key text, p_payload jsonb, p_email text default null
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_owner text;
  v_business text;
  v_rows integer;
begin
  select coalesce(nullif(btrim(p_email), ''), a.email), coalesce(o.owner_legal_name, a.full_name), coalesce(b.business_name, a.full_name)
    into v_email, v_owner, v_business
  from public.account_applications a
  left join public.application_businesses b on b.application_id = a.id
  left join public.application_identities o on o.application_id = a.id
  where a.tenant_id = p_tenant_id and a.status in ('approved', 'suspended')
  limit 1;
  if v_email is null then return false; end if;

  insert into public.mail_outbox (tenant_id, kind, dedupe_key, recipient, recipient_name, business_name, payload)
  values (p_tenant_id, p_kind, p_key, v_email, v_owner, v_business, coalesce(p_payload, '{}'::jsonb))
  on conflict (dedupe_key) do nothing;
  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke all on function public.enqueue_mail(uuid, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.enqueue_mail(uuid, text, text, jsonb, text) to service_role;

-- a new invoice
create or replace function public.queue_invoice_mail()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.enqueue_mail(
    new.tenant_id, 'invoice_issued', 'invoice_issued:' || new.id,
    jsonb_build_object('invoice_number', new.invoice_number, 'kind', new.invoice_kind, 'plan', new.tier_name,
                       'total_cents', new.total_cents, 'due_at', new.due_at),
    new.billed_to_email
  );
  return new;
end;
$$;

drop trigger if exists queue_invoice_mail on public.subscription_invoices;
create trigger queue_invoice_mail
  after insert on public.subscription_invoices
  for each row when (new.status = 'unpaid')
  execute function public.queue_invoice_mail();

-- an administrator's decision on a payment proof. a proof closed because the invoice was voided is not a decision
create or replace function public.queue_payment_mail()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.subscription_invoices%rowtype;
  v_balance integer;
begin
  select * into v_invoice from public.subscription_invoices where id = new.invoice_id;
  if not found or v_invoice.status = 'void' then return new; end if;

  if new.status = 'verified' then
    v_balance := greatest(v_invoice.total_cents - v_invoice.amount_paid_cents - coalesce(new.verified_amount_cents, 0), 0);
    perform public.enqueue_mail(
      new.tenant_id, 'payment_verified', 'payment_verified:' || new.id,
      jsonb_build_object('invoice_number', v_invoice.invoice_number, 'verified_cents', coalesce(new.verified_amount_cents, new.amount_cents),
                         'balance_cents', v_balance, 'paid_in_full', v_balance = 0),
      v_invoice.billed_to_email
    );
  else
    perform public.enqueue_mail(
      new.tenant_id, 'payment_rejected', 'payment_rejected:' || new.id,
      jsonb_build_object('invoice_number', v_invoice.invoice_number, 'reason', coalesce(new.reviewer_notes, '')),
      v_invoice.billed_to_email
    );
  end if;
  return new;
end;
$$;

drop trigger if exists queue_payment_mail on public.subscription_payment_submissions;
create trigger queue_payment_mail
  after update of status on public.subscription_payment_submissions
  for each row when (old.status = 'pending_verification' and new.status in ('verified', 'rejected'))
  execute function public.queue_payment_mail();

-- access taken away or given back by billing (a manual suspension never touches this marker)
create or replace function public.queue_restriction_mail()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.billing_restricted_at is not null then
    perform public.enqueue_mail(new.tenant_id, 'account_restricted', 'account_restricted:' || new.id || ':' || extract(epoch from new.billing_restricted_at)::bigint, '{}'::jsonb);
  else
    perform public.enqueue_mail(new.tenant_id, 'account_restored', 'account_restored:' || new.id || ':' || extract(epoch from now())::bigint, '{}'::jsonb);
  end if;
  return new;
end;
$$;

drop trigger if exists queue_restriction_mail on public.subscriptions;
create trigger queue_restriction_mail
  after update of billing_restricted_at on public.subscriptions
  for each row when (old.billing_restricted_at is distinct from new.billing_restricted_at)
  execute function public.queue_restriction_mail();

-- ---------------------------------------------------------------- the warning before a restriction

-- three days before an unpaid invoice restricts the account, tell the owner once
create or replace function public.queue_restriction_warnings()
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_invoice record;
  v_count integer := 0;
begin
  for v_invoice in
    select i.id, i.tenant_id, i.invoice_number, i.total_cents, i.amount_paid_cents, i.due_at, i.billed_to_email
    from public.subscription_invoices i
    join public.subscriptions s on s.id = i.subscription_id
    where i.status in ('unpaid', 'overdue')
      and i.due_at + interval '4 days' < now()
      and i.due_at + interval '7 days' > now()
      and s.billing_restricted_at is null
      and (s.restriction_hold_until is null or s.restriction_hold_until < now())
      and s.status in ('active', 'past_due')
  loop
    if public.enqueue_mail(
      v_invoice.tenant_id, 'restriction_warning', 'restriction_warning:' || v_invoice.id,
      jsonb_build_object('invoice_number', v_invoice.invoice_number,
                         'balance_cents', greatest(v_invoice.total_cents - v_invoice.amount_paid_cents, 0),
                         'restrict_on', v_invoice.due_at + interval '7 days'),
      v_invoice.billed_to_email
    ) then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- the hourly job keeps its name and gains the warnings
alter function public.run_billing() rename to run_billing_steps;

create or replace function public.run_billing()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
begin
  return public.run_billing_steps() || jsonb_build_object('warned', public.queue_restriction_warnings());
end;
$$;

-- ---------------------------------------------------------------- sending

-- takes the mail that is due and pushes its next attempt back, so two senders never send the same one.
-- the wait grows with each failure: 5 minutes, then 15, 45 and 135
create or replace function public.claim_mail(p_limit integer)
returns setof public.mail_outbox
language sql
security invoker
set search_path = ''
as $$
  update public.mail_outbox m
     set attempts = m.attempts + 1,
         next_attempt_at = now() + (interval '5 minutes' * power(3, m.attempts))
   where m.id in (
     select id from public.mail_outbox
      where status = 'pending' and next_attempt_at <= now()
      order by created_at
      limit greatest(least(p_limit, 50), 1)
      for update skip locked
   )
  returning m.*;
$$;

revoke all on function public.queue_restriction_warnings() from public, anon, authenticated;
revoke all on function public.run_billing() from public, anon, authenticated;
revoke all on function public.claim_mail(integer) from public, anon, authenticated;
revoke all on function public.queue_invoice_mail() from public, anon, authenticated;
revoke all on function public.queue_payment_mail() from public, anon, authenticated;
revoke all on function public.queue_restriction_mail() from public, anon, authenticated;
grant execute on function public.queue_restriction_warnings() to service_role;
grant execute on function public.run_billing() to service_role;
grant execute on function public.claim_mail(integer) to service_role;

commit;
