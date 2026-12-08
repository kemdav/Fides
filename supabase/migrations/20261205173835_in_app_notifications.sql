-- ============================================================
-- Fides: in-app notifications (CPG-87 customers, CPG-225 team)
--
-- The database writes them, so every path that changes a booking, waiting
-- list entry, inquiry or payment sends them. People only read their own.
-- ============================================================

begin;

-- customers have no membership, so a recipient is any account
alter table public.notifications drop constraint if exists notifications_recipient_membership_fkey;
alter table public.notifications
  add column if not exists audience text not null default 'team'
  constraint notifications_audience_check check (audience in ('team', 'customer'));

create index if not exists notifications_inbox_idx
  on public.notifications (recipient_id, tenant_id, audience, created_at desc);
create index if not exists notifications_appointment_idx
  on public.notifications (tenant_id, (payload ->> 'appointmentId'));

-- ---------------------------------------------------------------------------
-- access: your own, and only while you still belong to that business
-- ---------------------------------------------------------------------------
drop policy if exists notifications_recipient_or_admin_read on public.notifications;
drop policy if exists notifications_recipient_update on public.notifications;

create policy notifications_own_read on public.notifications
for select to authenticated
using (
  recipient_id = (select auth.uid())
  and case audience
    when 'team' then
      exists (select 1 from public.tenant_memberships m
              where m.tenant_id = notifications.tenant_id and m.profile_id = (select auth.uid()) and m.role <> 'customer')
      or exists (select 1 from public.profiles p
              where p.id = (select auth.uid()) and p.tenant_id = notifications.tenant_id and p.role <> 'customer')
    else
      exists (select 1 from public.customers c
              where c.tenant_id = notifications.tenant_id and c.profile_id = (select auth.uid()))
  end
);

-- the select policy also limits which rows an update can reach
create policy notifications_own_update on public.notifications
for update to authenticated
using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- writing. trigger helpers only, no client can call them
-- ---------------------------------------------------------------------------

-- owners, admins and receptionists (the desk), plus the staff member the work is assigned to
create or replace function public.notification_team(p_tenant_id uuid, p_staff_id uuid, p_include_desk boolean default true)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.profile_id from public.tenant_memberships m
  where p_include_desk and m.tenant_id = p_tenant_id and m.role in ('owner', 'admin', 'receptionist')
  union
  select p.id from public.profiles p
  where p_include_desk and p.tenant_id = p_tenant_id and p.role in ('owner', 'admin', 'receptionist')
  union
  select s.profile_id from public.staff_members s
  join public.tenant_memberships m on m.tenant_id = s.tenant_id and m.profile_id = s.profile_id
  where s.tenant_id = p_tenant_id and s.id = p_staff_id and s.active
$$;

-- nobody is told about what they just did themselves
create or replace function public.emit_notification(
  p_tenant_id uuid, p_audience text, p_type text, p_payload jsonb, p_recipients uuid[]
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (tenant_id, recipient_id, audience, type, payload)
  select p_tenant_id, p.id, p_audience, p_type, p_payload
  from public.profiles p
  where p.id = any (p_recipients) and p.id is distinct from auth.uid()
$$;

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

create or replace function public.notify_waitlist_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_customer uuid;
  v_starts timestamptz;
  v_zone text;
  v_payload jsonb;
begin
  select c.full_name, c.profile_id into v_name, v_customer
  from public.customers c where c.tenant_id = new.tenant_id and c.id = new.customer_id;
  select a.starts_at, a.timezone into v_starts, v_zone
  from public.appointments a where a.tenant_id = new.tenant_id and a.id = new.converted_appointment_id;

  v_payload := jsonb_strip_nulls(jsonb_build_object(
    'entryId', new.id, 'appointmentId', new.converted_appointment_id,
    'customerName', coalesce(v_name, new.guest_name), 'startsAt', v_starts, 'timezone', v_zone
  ));

  if new.status = 'converted' then
    perform public.emit_notification(new.tenant_id, 'team', 'waitlist_converted', v_payload,
      array(select public.notification_team(new.tenant_id, new.staff_id)));
  elsif new.status = 'notified' then
    perform public.emit_notification(new.tenant_id, 'customer', 'waitlist_slot', v_payload, array[v_customer]);
  end if;
  return null;
end;
$$;

create or replace function public.notify_new_inquiry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- only people who can open the inquiry itself, which needs a membership
  perform public.emit_notification(new.tenant_id, 'team', 'inquiry_new',
    jsonb_build_object('inquiryId', new.id, 'senderName', new.name, 'topic', new.topic),
    array(select m.profile_id from public.tenant_memberships m
          where m.tenant_id = new.tenant_id and m.role in ('owner', 'admin', 'receptionist')));
  return null;
end;
$$;

create or replace function public.notify_payment_received()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
begin
  if new.status <> 'paid' then return null; end if;
  if tg_op = 'UPDATE' then
    if old.status = 'paid' then return null; end if;
  end if;
  select c.profile_id into v_customer
  from public.customers c
  where c.tenant_id = new.tenant_id
    and c.id = coalesce(new.customer_id, (select a.customer_id from public.appointments a
                                          where a.tenant_id = new.tenant_id and a.id = new.appointment_id));
  perform public.emit_notification(new.tenant_id, 'customer', 'payment_received',
    jsonb_strip_nulls(jsonb_build_object('appointmentId', new.appointment_id, 'amountCents', new.amount_cents)),
    array[v_customer]);
  return null;
end;
$$;

-- a notice about a removed booking, or for someone who left the team, goes with it
create or replace function public.drop_appointment_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
  where n.tenant_id = old.tenant_id and n.payload ->> 'appointmentId' = old.id::text;
  return null;
end;
$$;

create or replace function public.drop_member_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
  where n.tenant_id = old.tenant_id and n.recipient_id = old.profile_id and n.audience = 'team';
  return null;
end;
$$;

revoke all on function public.notification_team(uuid, uuid, boolean) from public, anon, authenticated;
revoke all on function public.emit_notification(uuid, text, text, jsonb, uuid[]) from public, anon, authenticated;
revoke all on function public.notify_appointment_change() from public, anon, authenticated;
revoke all on function public.notify_waitlist_change() from public, anon, authenticated;
revoke all on function public.notify_new_inquiry() from public, anon, authenticated;
revoke all on function public.notify_payment_received() from public, anon, authenticated;
revoke all on function public.drop_appointment_notifications() from public, anon, authenticated;
revoke all on function public.drop_member_notifications() from public, anon, authenticated;

create trigger appointments_notify after insert or update of status, starts_at on public.appointments
for each row execute function public.notify_appointment_change();

create trigger waitlist_notify after update of status on public.waitlist_entries
for each row when (old.status is distinct from new.status) execute function public.notify_waitlist_change();

create trigger inquiries_notify after insert on public.inquiries
for each row execute function public.notify_new_inquiry();

create trigger payments_notify after insert or update of status on public.payments
for each row execute function public.notify_payment_received();

create trigger appointments_drop_notifications after delete on public.appointments
for each row execute function public.drop_appointment_notifications();

create trigger memberships_drop_notifications after delete on public.tenant_memberships
for each row execute function public.drop_member_notifications();

commit;
