-- ============================================================
-- Fides: a reminder the day before a confirmed appointment
-- ============================================================

begin;

create extension if not exists pg_cron;

-- once per booking and time, so a moved appointment is reminded again
create or replace function public.send_booking_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.notifications (tenant_id, recipient_id, audience, type, payload)
  select a.tenant_id, c.profile_id, 'customer', 'booking_reminder',
         jsonb_build_object('appointmentId', a.id, 'customerName', c.full_name, 'startsAt', a.starts_at, 'timezone', a.timezone)
  from public.appointments a
  join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
  join public.tenants t on t.id = a.tenant_id and t.status = 'active'
  where c.profile_id is not null
    and a.status = 'confirmed'
    and a.starts_at > now()
    and a.starts_at <= now() + interval '24 hours'
    and not exists (
      select 1 from public.notifications n
      where n.tenant_id = a.tenant_id
        and n.payload ->> 'appointmentId' = a.id::text
        and n.type = 'booking_reminder'
        and (n.payload ->> 'startsAt')::timestamptz = a.starts_at
    );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.send_booking_reminders() from public, anon, authenticated;

select cron.schedule('booking-reminders', '7 * * * *', $job$select public.send_booking_reminders()$job$);

commit;
