-- ============================================================
-- Fides: customers read their payments through a fixed column list
--
-- payments_customer_select let a signed-in customer select every column of
-- their own payments straight from the api, including merchant notes, refund
-- and void reasons and who recorded the payment. row policies cannot hide
-- columns, and column grants would hide them from merchants too, so customers
-- now read through this function and the policy is dropped.
-- ============================================================

begin;

create or replace function public.customer_payments(p_tenant_id uuid)
returns table (
  id               uuid,
  appointment_id   uuid,
  customer_id      uuid,
  amount_cents     integer,
  net_cents        integer,
  vat_cents        integer,
  method           public.payment_method,
  status           public.payment_status,
  reference        text,
  reference_number text,
  paid_at          timestamptz,
  created_at       timestamptz,
  refunded_at      timestamptz,
  voided_at        timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  -- only rows of customer records linked to the caller, the same rows the old policy allowed
  select p.id, p.appointment_id, p.customer_id, p.amount_cents, p.net_cents, p.vat_cents, p.method, p.status,
         p.reference, p.reference_number, p.paid_at, p.created_at, p.refunded_at, p.voided_at
  from public.payments p
  join public.customers c on c.id = p.customer_id and c.tenant_id = p.tenant_id
  where p.tenant_id = p_tenant_id
    and auth.uid() is not null
    and c.profile_id = auth.uid();
$$;

revoke all on function public.customer_payments(uuid) from public, anon;
grant execute on function public.customer_payments(uuid) to authenticated, service_role;

drop policy if exists payments_customer_select on public.payments;

commit;
