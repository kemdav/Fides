begin;

-- return appointment events to the shared notification and preference pipeline.
drop trigger if exists appointment_notifications_and_mail on public.appointments;
drop trigger if exists customer_appointment_notifications on public.appointments;
drop function if exists public.notify_customer_appointment_change();

alter table public.notifications
  drop constraint if exists notifications_recipient_membership_fkey,
  drop constraint if exists notifications_recipient_customer_fkey,
  drop column if exists merchant_recipient_id,
  drop column if exists customer_recipient_id;

insert into public.notifications (id, tenant_id, recipient_id, audience, type, payload, channel, read_at, created_at)
select h.id, h.tenant_id, h.recipient_id, h.audience, h.type, h.payload, h.channel, h.read_at, h.created_at
from public.notification_merge_hold h
join public.tenants t on t.id = h.tenant_id
join public.profiles p on p.id = h.recipient_id
on conflict (id) do nothing;

drop table public.notification_merge_hold;

-- preserve the id and read state of existing notices written by the customer branch.
update public.notifications
set audience = case when starts_with(type, 'customer_appointment_') then 'customer' else audience end,
    type = case type
      when 'customer_appointment_pending' then 'booking_received'
      when 'customer_appointment_confirmed' then 'booking_confirmed'
      when 'customer_appointment_rejected' then 'booking_rejected'
      when 'customer_appointment_rescheduled' then 'booking_rescheduled'
      when 'customer_appointment_cancelled' then 'booking_cancelled'
      when 'appointment_created' then 'booking_new'
      when 'appointment_rescheduled' then 'booking_rescheduled'
      when 'appointment_cancelled' then 'booking_cancelled'
    end,
    payload = jsonb_strip_nulls(jsonb_build_object(
      'appointmentId', payload -> 'appointment_id',
      'customerName', payload -> 'customer_name',
      'startsAt', payload -> 'starts_at',
      'timezone', payload -> 'timezone'
    ))
where type in (
  'customer_appointment_pending', 'customer_appointment_confirmed',
  'customer_appointment_rejected', 'customer_appointment_rescheduled',
  'customer_appointment_cancelled', 'appointment_created', 'appointment_rescheduled', 'appointment_cancelled'
);

create or replace function public.notify_appointment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_customer uuid;
  v_payload jsonb;
  v_by_customer boolean;
  v_desk uuid[];
  v_assigned uuid[];
  v_moved boolean := false;
begin
  select c.full_name, c.profile_id into v_name, v_customer
  from public.customers c where c.tenant_id = new.tenant_id and c.id = new.customer_id;

  v_payload := jsonb_build_object(
    'appointmentId', new.id, 'customerName', v_name, 'startsAt', new.starts_at, 'timezone', new.timezone
  );
  v_by_customer := coalesce(auth.uid() = v_customer, false);
  v_desk := array(select public.notification_team(new.tenant_id, new.staff_id));
  v_assigned := array(select public.notification_team(new.tenant_id, new.staff_id, false));

  if tg_op = 'INSERT' then
    if new.source = 'online' then
      perform public.emit_notification(new.tenant_id, 'team',
        case when new.status = 'pending_approval' then 'booking_pending' else 'booking_new' end, v_payload, v_desk);
    -- a converted waiting list entry sends its own notice
    elsif new.waitlist_entry_id is null then
      perform public.emit_notification(new.tenant_id, 'team', 'booking_assigned', v_payload, v_assigned);
    end if;
    if new.status in ('pending_approval', 'confirmed') then
      perform public.emit_notification(new.tenant_id, 'customer',
        case when new.status = 'pending_approval' then 'booking_received' else 'booking_confirmed' end,
        v_payload, array[v_customer]);
    end if;
    return null;
  end if;

  if new.starts_at is distinct from old.starts_at then
    v_moved := true;
    v_payload := v_payload || jsonb_build_object('previousStartsAt', old.starts_at);
    if v_by_customer then
      perform public.emit_notification(new.tenant_id, 'team', 'booking_rescheduled_by_customer', v_payload, v_desk);
    else
      perform public.emit_notification(new.tenant_id, 'team', 'booking_rescheduled', v_payload, v_assigned);
      perform public.emit_notification(new.tenant_id, 'customer', 'booking_rescheduled', v_payload, array[v_customer]);
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'cancelled' then
      if v_by_customer then
        perform public.emit_notification(new.tenant_id, 'team', 'booking_cancelled_by_customer', v_payload, v_desk);
      else
        perform public.emit_notification(new.tenant_id, 'team', 'booking_cancelled', v_payload, v_assigned);
        perform public.emit_notification(new.tenant_id, 'customer', 'booking_cancelled', v_payload, array[v_customer]);
      end if;
    elsif new.status = 'checked_in' then
      perform public.emit_notification(new.tenant_id, 'team', 'checked_in', v_payload, v_desk);
    elsif new.status = 'confirmed' and old.status = 'pending_approval' and not v_moved then
      perform public.emit_notification(new.tenant_id, 'customer', 'booking_confirmed', v_payload, array[v_customer]);
    elsif new.status = 'rejected' then
      perform public.emit_notification(new.tenant_id, 'customer', 'booking_rejected', v_payload, array[v_customer]);
    elsif new.status = 'completed' then
      perform public.emit_notification(new.tenant_id, 'customer', 'booking_completed', v_payload, array[v_customer]);
    end if;
  end if;
  return null;
end;
$$;

commit;
