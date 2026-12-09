begin;

-- only the appointment trigger can call this function, including for customer bookings.
create function public.notify_customer_appointment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
begin
  if tg_op = 'INSERT' then
    v_type := case new.status
      when 'pending_approval' then 'customer_appointment_pending'
      when 'confirmed' then 'customer_appointment_confirmed'
    end;
  elsif old.status is distinct from new.status and new.status = 'cancelled' then
    v_type := 'customer_appointment_cancelled';
  elsif old.status is distinct from new.status and new.status = 'rejected' then
    v_type := 'customer_appointment_rejected';
  elsif old.status is distinct from new.status and new.status = 'confirmed' then
    v_type := 'customer_appointment_confirmed';
  elsif old.starts_at is distinct from new.starts_at and new.status in ('pending_approval', 'confirmed') then
    v_type := 'customer_appointment_rescheduled';
  end if;

  if v_type is not null then
    insert into public.notifications (tenant_id, recipient_id, type, payload, channel)
    select new.tenant_id, c.profile_id, v_type, jsonb_build_object('appointment_id', new.id), 'in_app'
    from public.customers c
    where c.tenant_id = new.tenant_id and c.id = new.customer_id and c.profile_id is not null;
  end if;

  return new;
end;
$$;

revoke all on function public.notify_customer_appointment_change() from public, anon, authenticated;

create trigger customer_appointment_notifications
after insert or update of starts_at, status on public.appointments
for each row execute function public.notify_customer_appointment_change();

commit;
