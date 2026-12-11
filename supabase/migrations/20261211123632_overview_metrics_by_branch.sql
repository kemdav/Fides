-- the overview cards follow the branch picked in the switcher. a null branch keeps the whole-business totals.
-- payments belong to a branch through their appointment; a payment without one only counts in the whole-business view.

drop function if exists public.get_merchant_overview_metrics(uuid, timestamptz, timestamptz, timestamptz, timestamptz);

create or replace function public.get_merchant_overview_metrics(
  p_tenant_id uuid,
  p_current_start timestamptz,
  p_current_end timestamptz,
  p_previous_start timestamptz,
  p_previous_end timestamptz,
  p_branch_id uuid default null
)
returns table (
  revenue_cents bigint,
  revenue_change_percent numeric,
  booking_count bigint,
  active_customer_count bigint,
  customer_growth_percent numeric,
  average_order_value_cents bigint
)
language sql
stable
set search_path = public
as $$
with branch_payments as (
  select p.amount_cents, p.paid_at
  from public.payments p
  where p.tenant_id = p_tenant_id
    and p.status = 'paid'
    and p.paid_at >= least(p_previous_start, p_current_start)
    and p.paid_at < greatest(p_previous_end, p_current_end)
    and (p_branch_id is null or exists (
      select 1 from public.appointments a
      where a.tenant_id = p.tenant_id and a.id = p.appointment_id and a.branch_id = p_branch_id
    ))
),
current_payments as (
  select amount_cents from branch_payments where paid_at >= p_current_start and paid_at < p_current_end
),
previous_payments as (
  select amount_cents from branch_payments where paid_at >= p_previous_start and paid_at < p_previous_end
),
branch_bookings as (
  select customer_id, starts_at
  from public.appointments
  where tenant_id = p_tenant_id
    and starts_at >= least(p_previous_start, p_current_start)
    and starts_at < greatest(p_previous_end, p_current_end)
    and status not in ('cancelled', 'rejected', 'expired', 'no_show')
    and (p_branch_id is null or branch_id = p_branch_id)
),
current_bookings as (
  select count(*) as booking_count,
         count(distinct customer_id) filter (where customer_id is not null) as active_customer_count
  from branch_bookings
  where starts_at >= p_current_start and starts_at < p_current_end
),
previous_bookings as (
  select count(distinct customer_id) filter (where customer_id is not null) as active_customer_count
  from branch_bookings
  where starts_at >= p_previous_start and starts_at < p_previous_end
),
totals as (
  select
    coalesce((select sum(amount_cents) from current_payments), 0)::bigint as current_revenue,
    coalesce((select sum(amount_cents) from previous_payments), 0)::bigint as previous_revenue,
    coalesce((select avg(amount_cents) from current_payments), 0)::bigint as average_order_value
)
select
  current_revenue as revenue_cents,
  case when previous_revenue = 0
       then case when current_revenue = 0 then 0 else 100 end
       else round(((current_revenue - previous_revenue)::numeric / previous_revenue) * 100, 2)
  end as revenue_change_percent,
  current_bookings.booking_count,
  current_bookings.active_customer_count,
  case when previous_bookings.active_customer_count = 0
       then case when current_bookings.active_customer_count = 0 then 0 else 100 end
       else round(((current_bookings.active_customer_count - previous_bookings.active_customer_count)::numeric
         / previous_bookings.active_customer_count) * 100, 2)
  end as customer_growth_percent,
  average_order_value as average_order_value_cents
from totals, current_bookings, previous_bookings;
$$;

revoke all on function public.get_merchant_overview_metrics(uuid, timestamptz, timestamptz, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.get_merchant_overview_metrics(uuid, timestamptz, timestamptz, timestamptz, timestamptz, uuid) to authenticated;

notify pgrst, 'reload schema';
