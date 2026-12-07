-- ============================================================
-- Fides: one-click unsubscribe, and undeliverable email shows to admins
-- ============================================================

begin;

-- ---------------------------------------------------------------------------
-- one secret per person and business, carried by the link in their email.
-- it can only switch email off, so it needs no sign-in
-- ---------------------------------------------------------------------------
create table if not exists public.notification_unsubscribe_links (
  token uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  audience text not null check (audience in ('team', 'customer')),
  created_at timestamptz not null default now(),
  unique (tenant_id, profile_id, audience)
);

create index if not exists notification_unsubscribe_links_profile_idx on public.notification_unsubscribe_links (profile_id);

alter table public.notification_unsubscribe_links enable row level security;
revoke all on public.notification_unsubscribe_links from public, anon, authenticated;
grant select, insert, update, delete on public.notification_unsubscribe_links to service_role;

/** the token and topic for one queued email */
create or replace function public.notification_unsubscribe_link(p_delivery_id uuid)
returns table (token uuid, topic text)
language sql
security invoker
set search_path = ''
as $$
  with queued as (
    select o.tenant_id, o.recipient_id, o.audience, o.type
    from public.notification_outbox o where o.id = p_delivery_id
  ), link as (
    insert into public.notification_unsubscribe_links as l (tenant_id, profile_id, audience)
    select q.tenant_id, q.recipient_id, q.audience from queued q
    on conflict (tenant_id, profile_id, audience) do update set audience = l.audience
    returning l.token
  )
  select link.token, public.notification_topic(queued.type, queued.audience) from link, queued
$$;

-- false when the link or topic means nothing. the bell is left as it was
create or replace function public.unsubscribe_notification_email(p_token uuid, p_topic text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_link public.notification_unsubscribe_links%rowtype;
begin
  select * into v_link from public.notification_unsubscribe_links l where l.token = p_token;
  if not found then return false; end if;
  if not coalesce(
    (v_link.audience = 'team' and p_topic in ('bookings', 'visits', 'inquiries'))
    or (v_link.audience = 'customer' and p_topic in ('bookings', 'reminders', 'payments', 'waitlist')), false) then
    return false;
  end if;

  insert into public.notification_preferences (tenant_id, profile_id, audience, topic, in_app, email)
  values (v_link.tenant_id, v_link.profile_id, v_link.audience, p_topic, true, false)
  on conflict (tenant_id, profile_id, audience, topic) do update set email = false;

  delete from public.notification_outbox o
  where o.tenant_id = v_link.tenant_id and o.recipient_id = v_link.profile_id and o.audience = v_link.audience
    and o.status = 'pending' and public.notification_topic(o.type, o.audience) = p_topic;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- given up on: one line a day per business in the admin activity log.
-- no address or name of the recipient goes into it
-- ---------------------------------------------------------------------------
create or replace function public.log_undelivered_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_activity_log (application_id, business_name, actor, action, category, before_value, after_value, reason)
  select a.id, coalesce(b.business_name, a.full_name), 'System', 'Email not delivered', 'account',
         'Notification email', 'Gave up after repeated failures',
         'A booking or storefront notice could not be emailed. Check the email setup.'
  from public.account_applications a
  left join public.application_businesses b on b.application_id = a.id
  where a.tenant_id = new.tenant_id and a.status in ('approved', 'suspended')
    and not exists (
      select 1 from public.admin_activity_log l
      where l.application_id = a.id and l.action = 'Email not delivered'
        and l.before_value = 'Notification email' and l.created_at > now() - interval '1 day'
    )
  limit 1;
  return null;
end;
$$;

-- an expired notice was never tried, so it is not a delivery failure
drop trigger if exists notification_outbox_undelivered on public.notification_outbox;
create trigger notification_outbox_undelivered
after update of status on public.notification_outbox
for each row when (old.status = 'pending' and new.status = 'failed' and new.last_error is distinct from 'expired')
execute function public.log_undelivered_notification();

revoke all on function public.notification_unsubscribe_link(uuid) from public, anon, authenticated;
revoke all on function public.unsubscribe_notification_email(uuid, text) from public, anon, authenticated;
revoke all on function public.log_undelivered_notification() from public, anon, authenticated;
grant execute on function public.notification_unsubscribe_link(uuid) to service_role;
grant execute on function public.unsubscribe_notification_email(uuid, text) to service_role;

commit;
