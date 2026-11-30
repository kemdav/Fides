-- one row per customer and per appointment, with the figures and names the merchant lists show,
-- so they can be searched, counted and paged in the database.
-- security_invoker: row level security of the signed-in user applies, so a business sees only its own rows.

create view public.customer_registry
with (security_invoker = true) as
select
  c.id,
  c.tenant_id,
  c.full_name,
  c.email,
  c.phone,
  c.birthday,
  c.marketing_opt_in,
  c.archived_at,
  c.created_at,
  c.profile_id is not null as registered,
  case
    when c.profile_id is not null then 'registered'
    when i.status = 'pending' and i.expires_at >= now() then 'invite_sent'
    when i.status = 'expired' or i.status = 'pending' then 'invite_expired'
    else 'invite_not_sent'
  end as invite_status,
  v.total_visits,
  v.last_visit_at,
  p.lifetime_spend_cents,
  n.notes_count,
  coalesce(v.last_visit_at, c.created_at) as sort_at
from public.customers c
left join lateral (
  select count(*)::int as total_visits, max(a.starts_at) as last_visit_at
  from public.appointments a
  where a.tenant_id = c.tenant_id and a.customer_id = c.id
) v on true
left join lateral (
  select coalesce(sum(amount_cents), 0)::bigint as lifetime_spend_cents
  from public.payments
  where tenant_id = c.tenant_id and customer_id = c.id and status = 'paid'
) p on true
left join lateral (
  select count(*)::int as notes_count
  from public.customer_notes
  where tenant_id = c.tenant_id and customer_id = c.id
) n on true
left join lateral (
  -- only the latest invitation decides what the registry shows
  select status, expires_at
  from public.customer_invitations
  where tenant_id = c.tenant_id and customer_id = c.id
  order by sent_at desc
  limit 1
) i on true;

create view public.appointment_list
with (security_invoker = true) as
select
  a.id,
  a.tenant_id,
  a.starts_at,
  a.status::text as status,
  a.source::text as source,
  a.staff_id,
  nullif(btrim(c.full_name), '') as customer_name,
  -- walk-ins without a customer record carry the name in the notes. staff are not shown it
  nullif(btrim(substring(a.notes from '(?i)customer:\s*([^\n;]+)')), '') as noted_name,
  m.full_name as staff_name,
  s.first_service,
  s.service_names,
  coalesce(s.staff_ids, '{}'::uuid[]) as assigned_staff_ids
from public.appointments a
left join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
left join public.staff_members m on m.tenant_id = a.tenant_id and m.id = a.staff_id
left join lateral (
  select
    (array_agg(sv.name order by sv.name))[1] as first_service,
    string_agg(sv.name, ', ' order by sv.name) as service_names,
    array_agg(aps.staff_id) filter (where aps.staff_id is not null) as staff_ids
  from public.appointment_services aps
  join public.services sv on sv.tenant_id = aps.tenant_id and sv.id = aps.service_id
  where aps.tenant_id = a.tenant_id and aps.appointment_id = a.id
) s on true;

revoke all on public.customer_registry, public.appointment_list from public, anon, authenticated;
grant select on public.customer_registry, public.appointment_list to authenticated, service_role;
