-- harden merchant reports and bir books:
-- 1. enforce owner/admin access at the database boundary (not only in server actions)
-- 2. snapshot historical vat from settled payments on the sales journal
-- 3. keep walk-in customer name extraction consistent across sales and cash books
-- 4. escape literal like wildcards in ledger totals
-- 5. persist each tenant's default bir tax classification (vat vs non_vat)

begin;

alter table public.tenant_settings
  add column if not exists tax_classification text not null default 'non_vat'
    check (tax_classification in ('vat', 'non_vat'));

-- security invoker so table rls still applies to the caller
create or replace function public.is_tenant_report_viewer(p_tenant_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    coalesce(auth.role(), '') = 'service_role'
    or current_user in ('postgres', 'supabase_admin', 'service_role')
    or public.is_platform_admin()
    or exists (
      select 1
      from public.tenant_memberships tm
      where tm.tenant_id = p_tenant_id
        and tm.profile_id = auth.uid()
        and tm.role in ('owner', 'admin')
    )
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.tenant_id = p_tenant_id
        and p.role in ('owner', 'admin')
    );
$$;

create or replace view public.report_ledger
with (security_invoker = true) as
select
  'sales'::text as book,
  a.id,
  a.tenant_id,
  a.starts_at as occurred_at,
  (a.starts_at at time zone 'Asia/Manila')::date as day,
  coalesce(
    nullif(btrim(c.full_name), ''),
    nullif(btrim(substring(a.notes from '(?i)customer:\s*([^\n;]+)')), ''),
    'Walk-in Client'
  ) as customer,
  coalesce(paid.reference, 'APT-' || upper(left(a.id::text, 8))) as reference,
  coalesce(lines.service, 'Service') as service,
  greatest(coalesce(lines.quantity, 0), 1) as quantity,
  coalesce(paid.method, 'unpaid') as method,
  coalesce(lines.category, 'Uncategorised') as category,
  m.full_name as staff_name,
  a.total_cents::bigint as gross_cents,
  (
    case
      when a.total_cents <= 0 then 0
      when coalesce(paid.paid_cents, 0) >= a.total_cents then least(coalesce(paid.paid_vat_cents, 0), a.total_cents)
      when coalesce(paid.paid_cents, 0) > 0 then
        coalesce(paid.paid_vat_cents, 0) + (
          (a.total_cents - paid.paid_cents)
          - round((a.total_cents - paid.paid_cents) / (1 + coalesce(s.vat_rate_percent, 12) / 100))
        )
      else a.total_cents - round(a.total_cents / (1 + coalesce(s.vat_rate_percent, 12) / 100))
    end
  )::bigint as vat_cents
from public.appointments a
left join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
left join public.staff_members m on m.tenant_id = a.tenant_id and m.id = a.staff_id
left join public.tenant_settings s on s.tenant_id = a.tenant_id
left join lateral (
  select
    (array_agg(sv.name order by sv.name))[1] || case when count(*) > 1 then ' +' || (count(*) - 1) else '' end as service,
    count(*)::int as quantity,
    (array_agg(cat.name order by sv.name))[1] as category
  from public.appointment_services aps
  join public.services sv on sv.tenant_id = aps.tenant_id and sv.id = aps.service_id
  left join public.service_categories cat on cat.tenant_id = sv.tenant_id and cat.id = sv.category_id
  where aps.tenant_id = a.tenant_id and aps.appointment_id = a.id
) lines on true
left join lateral (
  select
    (array_agg(coalesce(p.reference_number, p.reference) order by p.paid_at desc nulls last))[1] as reference,
    case
      when count(distinct case when p.method::text in ('gcash', 'maya', 'ewallet') then 'ewallet' else p.method::text end) > 1 then 'split'
      else min(case when p.method::text in ('gcash', 'maya', 'ewallet') then 'ewallet' else p.method::text end)
    end as method,
    coalesce(sum(p.amount_cents), 0)::bigint as paid_cents,
    coalesce(sum(p.vat_cents), 0)::bigint as paid_vat_cents
  from public.payments p
  where p.tenant_id = a.tenant_id and p.appointment_id = a.id and p.status = 'paid'
) paid on true
where a.status = 'completed'
  and public.is_tenant_report_viewer(a.tenant_id)
union all
select
  'cash',
  p.id,
  p.tenant_id,
  p.paid_at,
  (p.paid_at at time zone 'Asia/Manila')::date,
  coalesce(
    nullif(btrim(c.full_name), ''),
    nullif(btrim(substring(a.notes from '(?i)customer:\s*([^\n;]+)')), ''),
    'Walk-in Client'
  ),
  coalesce(p.reference_number, p.reference, 'PAY-' || upper(left(p.id::text, 8))),
  coalesce(lines.service, 'Payment'),
  greatest(coalesce(lines.quantity, 0), 1),
  case when p.method::text in ('gcash', 'maya', 'ewallet') then 'ewallet' else p.method::text end,
  coalesce(lines.category, 'Uncategorised'),
  m.full_name,
  p.amount_cents::bigint,
  p.vat_cents::bigint
from public.payments p
left join public.appointments a on a.tenant_id = p.tenant_id and a.id = p.appointment_id
left join public.customers c on c.tenant_id = p.tenant_id and c.id = coalesce(p.customer_id, a.customer_id)
left join public.staff_members m on m.tenant_id = p.tenant_id and m.id = a.staff_id
left join lateral (
  select
    (array_agg(sv.name order by sv.name))[1] || case when count(*) > 1 then ' +' || (count(*) - 1) else '' end as service,
    count(*)::int as quantity,
    (array_agg(cat.name order by sv.name))[1] as category
  from public.appointment_services aps
  join public.services sv on sv.tenant_id = aps.tenant_id and sv.id = aps.service_id
  left join public.service_categories cat on cat.tenant_id = sv.tenant_id and cat.id = sv.category_id
  where aps.tenant_id = p.tenant_id and aps.appointment_id = p.appointment_id
) lines on true
where p.status = 'paid'
  and p.paid_at is not null
  and public.is_tenant_report_viewer(p.tenant_id);

create or replace function public.report_ledger_totals(
  p_tenant_id uuid,
  p_book text,
  p_from date,
  p_to date,
  p_method text default null,
  p_category text default null,
  p_search text default null
)
returns table (records bigint, gross_cents bigint, vat_cents bigint)
language sql
stable
set search_path = ''
as $$
  select count(*), coalesce(sum(l.gross_cents), 0)::bigint, coalesce(sum(l.vat_cents), 0)::bigint
  from public.report_ledger l
  where public.is_tenant_report_viewer(p_tenant_id)
    and p_from <= p_to
    and l.tenant_id = p_tenant_id
    and l.book = p_book
    and l.day between p_from and p_to
    and (p_method is null or l.method = p_method)
    and (p_category is null or l.category = p_category)
    and (
      p_search is null
      or l.customer ilike '%' || replace(replace(replace(p_search, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%' escape E'\\'
      or l.reference ilike '%' || replace(replace(replace(p_search, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%' escape E'\\'
    );
$$;

create or replace function public.report_summary(
  p_tenant_id uuid,
  p_from date,
  p_to date,
  p_source text default null,
  p_trend_from date default null
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with scoped as (
    select a.id, a.staff_id, a.source::text as source, a.status::text as status, a.total_cents,
           (a.starts_at at time zone 'Asia/Manila')::date as day
    from public.appointments a
    where public.is_tenant_report_viewer(p_tenant_id)
      and p_from <= p_to
      and a.tenant_id = p_tenant_id
      and a.status in ('completed', 'cancelled', 'no_show')
      and a.starts_at >= (least(p_from, coalesce(p_trend_from, p_from))::timestamp at time zone 'Asia/Manila')
      and a.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Manila')
      and (p_source is null or a.source::text = p_source)
  ),
  period as (select * from scoped where day >= p_from),
  work as (
    select staff.id as staff_id,
           count(*) as services,
           sum(line.price_cents) as revenue,
           sum(
             case
               when staff.commission_value <= 0 then 0
               when staff.commission_type = 'percentage' then round(line.price_cents * staff.commission_value / 100)
               else round(staff.commission_value * 100)
             end
           ) as commission
    from period
    join public.appointment_services line on line.tenant_id = p_tenant_id and line.appointment_id = period.id
    join public.staff_members staff on staff.tenant_id = p_tenant_id and staff.id = coalesce(line.staff_id, period.staff_id)
    where period.status = 'completed'
    group by staff.id
  )
  select jsonb_build_object(
    'daily', coalesce((
      select jsonb_agg(d) from (
        select day, source, count(*) as count, sum(total_cents) as gross
        from period where status = 'completed' group by day, source order by day
      ) d
    ), '[]'::jsonb),
    'outcomes', coalesce((
      select jsonb_agg(o) from (
        select staff_id, status, count(*) as count from period group by staff_id, status
      ) o
    ), '[]'::jsonb),
    'staff', coalesce((select jsonb_agg(w) from work w), '[]'::jsonb),
    'months', coalesce((
      select jsonb_agg(t) from (
        select to_char(day, 'YYYY-MM') as month, sum(total_cents) as gross
        from scoped
        where status = 'completed' and p_trend_from is not null and day >= p_trend_from
        group by 1
      ) t
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.is_tenant_report_viewer(uuid) from public, anon;
grant execute on function public.is_tenant_report_viewer(uuid) to authenticated, service_role;
revoke all on public.report_ledger from public, anon, authenticated;
grant select on public.report_ledger to authenticated, service_role;
revoke all on function public.report_ledger_totals(uuid, text, date, date, text, text, text) from public, anon;
revoke all on function public.report_summary(uuid, date, date, text, date) from public, anon;
grant execute on function public.report_ledger_totals(uuid, text, date, date, text, text, text) to authenticated, service_role;
grant execute on function public.report_summary(uuid, date, date, text, date) to authenticated, service_role;

commit;
