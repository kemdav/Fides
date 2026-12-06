-- ============================================================
-- Fides: notification preferences, email delivery, cleanup
--
-- Each person chooses per topic where a notice goes. Email is queued here
-- and sent by the server, retrying until it works.
-- ============================================================

begin;

-- ---------------------------------------------------------------------------
-- preferences. no row means the defaults: in the app for everyone,
-- email for customers only
-- ---------------------------------------------------------------------------
create table if not exists public.notification_preferences (
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  audience text not null,
  topic text not null,
  in_app boolean not null,
  email boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, profile_id, audience, topic),
  constraint notification_preferences_topic_check check (
    (audience = 'team' and topic in ('bookings', 'visits', 'inquiries'))
    or (audience = 'customer' and topic in ('bookings', 'reminders', 'payments', 'waitlist'))
  )
);

create index if not exists notification_preferences_profile_idx on public.notification_preferences (profile_id);

drop trigger if exists set_updated_at on public.notification_preferences;
create trigger set_updated_at before update on public.notification_preferences
for each row execute function public.set_updated_at();

alter table public.notification_preferences enable row level security;
revoke all on public.notification_preferences from public, anon, authenticated;
grant select, insert, update on public.notification_preferences to authenticated;
grant select, insert, update, delete on public.notification_preferences to service_role;

create policy notification_preferences_own_read on public.notification_preferences
for select to authenticated
using (profile_id = (select auth.uid()));

create policy notification_preferences_own_insert on public.notification_preferences
for insert to authenticated
with check (
  profile_id = (select auth.uid())
  and case audience
    when 'team' then
      exists (select 1 from public.tenant_memberships m
              where m.tenant_id = notification_preferences.tenant_id and m.profile_id = (select auth.uid()) and m.role <> 'customer')
      or exists (select 1 from public.profiles p
              where p.id = (select auth.uid()) and p.tenant_id = notification_preferences.tenant_id and p.role <> 'customer')
    else
      exists (select 1 from public.customers c
              where c.tenant_id = notification_preferences.tenant_id and c.profile_id = (select auth.uid()))
  end
);

-- the key cannot move to another person, and the insert policy covers new rows
create policy notification_preferences_own_update on public.notification_preferences
for update to authenticated
using (profile_id = (select auth.uid()))
with check (
  profile_id = (select auth.uid())
  and case audience
    when 'team' then
      exists (select 1 from public.tenant_memberships m
              where m.tenant_id = notification_preferences.tenant_id and m.profile_id = (select auth.uid()) and m.role <> 'customer')
      or exists (select 1 from public.profiles p
              where p.id = (select auth.uid()) and p.tenant_id = notification_preferences.tenant_id and p.role <> 'customer')
    else
      exists (select 1 from public.customers c
              where c.tenant_id = notification_preferences.tenant_id and c.profile_id = (select auth.uid()))
  end
);

-- ---------------------------------------------------------------------------
-- the email outbox. no address is stored: it is looked up when sent
-- ---------------------------------------------------------------------------
create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  audience text not null check (audience in ('team', 'customer')),
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists notification_outbox_due_idx on public.notification_outbox (next_attempt_at) where status = 'pending';
create index if not exists notification_outbox_recipient_idx on public.notification_outbox (recipient_id);
create index if not exists notification_outbox_tenant_idx on public.notification_outbox (tenant_id, (payload ->> 'appointmentId'));

alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from public, anon, authenticated;
grant select, insert, update, delete on public.notification_outbox to service_role;

create or replace function public.notification_topic(p_type text, p_audience text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_audience = 'team' then
      case
        when p_type = 'inquiry_new' then 'inquiries'
        when p_type in ('checked_in', 'waitlist_converted') then 'visits'
        else 'bookings'
      end
    else
      case
        when p_type = 'booking_reminder' then 'reminders'
        when p_type = 'payment_received' then 'payments'
        when p_type = 'waitlist_slot' then 'waitlist'
        else 'bookings'
      end
  end
$$;

-- every notice now follows the recipient's choices. nobody is told about what they just did themselves
create or replace function public.emit_notification(
  p_tenant_id uuid, p_audience text, p_type text, p_payload jsonb, p_recipients uuid[]
)
returns void
language sql
security definer
set search_path = ''
as $$
  with chosen as (
    select p.id as recipient_id,
           coalesce(f.in_app, true) as in_app,
           coalesce(f.email, p_audience = 'customer') as email
    from public.profiles p
    left join public.notification_preferences f
      on f.tenant_id = p_tenant_id and f.profile_id = p.id and f.audience = p_audience
     and f.topic = public.notification_topic(p_type, p_audience)
    where p.id = any (p_recipients) and p.id is distinct from auth.uid()
  ), bell as (
    insert into public.notifications (tenant_id, recipient_id, audience, type, payload)
    select p_tenant_id, c.recipient_id, p_audience, p_type, p_payload
    from chosen c where c.in_app
  )
  insert into public.notification_outbox (tenant_id, recipient_id, audience, type, payload)
  select p_tenant_id, c.recipient_id, p_audience, p_type, p_payload
  from chosen c
  where c.email
$$;

-- ---------------------------------------------------------------------------
-- reminders keep their own record, so muting or cleaning up never sends one twice
-- ---------------------------------------------------------------------------
create table if not exists public.appointment_reminders (
  appointment_id uuid not null references public.appointments (id) on delete cascade,
  starts_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (appointment_id, starts_at)
);

alter table public.appointment_reminders enable row level security;
revoke all on public.appointment_reminders from public, anon, authenticated;
grant select, delete on public.appointment_reminders to service_role;

insert into public.appointment_reminders (appointment_id, starts_at)
select a.id, (n.payload ->> 'startsAt')::timestamptz
from public.notifications n
join public.appointments a on a.tenant_id = n.tenant_id and a.id::text = n.payload ->> 'appointmentId'
where n.type = 'booking_reminder'
on conflict do nothing;

create or replace function public.send_booking_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due record;
  v_count integer := 0;
begin
  for v_due in
    with due as (
      insert into public.appointment_reminders (appointment_id, starts_at)
      select a.id, a.starts_at
      from public.appointments a
      join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
      join public.tenants t on t.id = a.tenant_id and t.status = 'active'
      where c.profile_id is not null
        and a.status = 'confirmed'
        and a.starts_at > now()
        and a.starts_at <= now() + interval '24 hours'
      on conflict do nothing
      returning appointment_id
    )
    select a.id, a.tenant_id, a.starts_at, a.timezone, c.full_name, c.profile_id
    from due
    join public.appointments a on a.id = due.appointment_id
    join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
  loop
    perform public.emit_notification(v_due.tenant_id, 'customer', 'booking_reminder',
      jsonb_build_object('appointmentId', v_due.id, 'customerName', v_due.full_name, 'startsAt', v_due.starts_at, 'timezone', v_due.timezone),
      array[v_due.profile_id]);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- leaving: unsent mail goes with the booking or the team member
-- ---------------------------------------------------------------------------
create or replace function public.drop_appointment_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.notifications n
  where n.tenant_id = old.tenant_id and n.payload ->> 'appointmentId' = old.id::text;
  delete from public.notification_outbox o
  where o.tenant_id = old.tenant_id and o.payload ->> 'appointmentId' = old.id::text and o.status = 'pending';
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
  delete from public.notification_outbox o
  where o.tenant_id = old.tenant_id and o.recipient_id = old.profile_id and o.audience = 'team';
  delete from public.notification_preferences f
  where f.tenant_id = old.tenant_id and f.profile_id = old.profile_id and f.audience = 'team';
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- sending. takes what is due and pushes its next attempt back, so two senders
-- never send the same one. the wait grows: 5 minutes, then 15, 45 and 135
-- ---------------------------------------------------------------------------
create or replace function public.claim_notification_deliveries(p_limit integer)
returns table (
  id uuid, tenant_id uuid, audience text, type text, payload jsonb, attempts integer,
  destination text, recipient_name text, business_name text, business_slug text
)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  -- no longer worth sending: too old, the person left, or the reminder no longer holds
  update public.notification_outbox o
     set status = 'failed', last_error = 'expired'
   where o.status = 'pending'
     and (
       o.created_at < now() - interval '2 days'
       or not case o.audience
         when 'team' then
           exists (select 1 from public.tenant_memberships m
                   where m.tenant_id = o.tenant_id and m.profile_id = o.recipient_id and m.role <> 'customer')
           or exists (select 1 from public.profiles p
                   where p.id = o.recipient_id and p.tenant_id = o.tenant_id and p.role <> 'customer')
         else
           exists (select 1 from public.customers c
                   where c.tenant_id = o.tenant_id and c.profile_id = o.recipient_id)
       end
       or (o.type = 'booking_reminder' and not exists (
         select 1 from public.appointments a
         where a.tenant_id = o.tenant_id and a.id::text = o.payload ->> 'appointmentId'
           and a.status = 'confirmed' and a.starts_at > now()
           and a.starts_at = (o.payload ->> 'startsAt')::timestamptz
       ))
     );

  return query
  with claimed as (
    update public.notification_outbox m
       set attempts = m.attempts + 1,
           next_attempt_at = now() + (interval '5 minutes' * power(3, m.attempts))
     where m.id in (
       select q.id from public.notification_outbox q
        where q.status = 'pending' and q.next_attempt_at <= now()
        order by q.created_at
        limit greatest(least(p_limit, 50), 1)
        for update skip locked
     )
    returning m.*
  )
  select c.id, c.tenant_id, c.audience, c.type, c.payload, c.attempts, p.email, p.full_name, t.name, t.slug::text
  from claimed c
  join public.profiles p on p.id = c.recipient_id
  join public.tenants t on t.id = c.tenant_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- cleanup: read notices after 90 days, any after 180, finished mail after 30
-- ---------------------------------------------------------------------------
create or replace function public.purge_notifications()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_notices integer;
  v_mail integer;
begin
  delete from public.notifications n
  where (n.read_at is not null and n.created_at < now() - interval '90 days')
     or n.created_at < now() - interval '180 days';
  get diagnostics v_notices = row_count;
  delete from public.notification_outbox o
  where o.status <> 'pending' and o.created_at < now() - interval '30 days';
  get diagnostics v_mail = row_count;
  delete from public.appointment_reminders r where r.starts_at < now() - interval '30 days';
  return jsonb_build_object('notifications', v_notices, 'deliveries', v_mail);
end;
$$;

revoke all on function public.notification_topic(text, text) from public, anon, authenticated;
revoke all on function public.claim_notification_deliveries(integer) from public, anon, authenticated;
revoke all on function public.purge_notifications() from public, anon, authenticated;
grant execute on function public.notification_topic(text, text) to service_role;
grant execute on function public.claim_notification_deliveries(integer) to service_role;
grant execute on function public.purge_notifications() to service_role;
grant execute on function public.send_booking_reminders() to service_role;

select cron.schedule('purge-notifications', '35 19 * * *', $job$select public.purge_notifications()$job$);

commit;
