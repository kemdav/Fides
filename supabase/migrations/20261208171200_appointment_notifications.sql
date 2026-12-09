begin;

alter table public.mail_outbox
  drop constraint if exists mail_outbox_kind_check;

alter table public.mail_outbox
  add constraint mail_outbox_kind_check
  check (kind in (
    'invoice_issued', 'payment_verified', 'payment_rejected',
    'restriction_warning', 'account_restricted', 'account_restored',
    'plan_price', 'appointment_event'
  ));

create or replace function public.notify_appointment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event text;
  v_notification_type text;
  v_event_key text;
  v_customer_name text;
  v_staff_name text;
  v_timezone text;
  v_business_name text;
  v_payload jsonb;
  v_recipient record;
begin
  if tg_op = 'INSERT' then
    v_event := 'created';
  elsif new.status = 'cancelled' and old.status is distinct from new.status then
    v_event := 'cancelled';
  elsif old.starts_at is distinct from new.starts_at then
    v_event := 'rescheduled';
  else
    return new;
  end if;

  v_notification_type := 'appointment_' || v_event;
  v_event_key := 'appointment:' || new.id::text || ':' || v_event || ':' ||
    case when tg_op = 'INSERT' then new.created_at::text else new.updated_at::text end;

  select
    coalesce(nullif(btrim(c.full_name), ''), 'Customer'),
    coalesce(nullif(btrim(sm.full_name), ''), 'Assigned staff'),
    coalesce(nullif(btrim(new.timezone), ''), 'Asia/Manila'),
    t.name
  into v_customer_name, v_staff_name, v_timezone, v_business_name
  from public.tenants t
  left join public.customers c
    on c.tenant_id = new.tenant_id and c.id = new.customer_id
  left join public.staff_members sm
    on sm.tenant_id = new.tenant_id and sm.id = new.staff_id
  where t.id = new.tenant_id;

  v_payload := jsonb_build_object(
    'event', v_event,
    'appointment_id', new.id,
    'customer_name', v_customer_name,
    'staff_name', v_staff_name,
    'starts_at', new.starts_at,
    'ends_at', new.ends_at,
    'timezone', v_timezone
  );

  for v_recipient in
    select p.id as recipient_id, p.email, p.full_name
    from public.tenant_memberships tm
    join public.profiles p on p.id = tm.profile_id
    where tm.tenant_id = new.tenant_id and tm.role = 'owner'
    union
    select p.id as recipient_id, p.email, p.full_name
    from public.staff_members sm
    join public.tenant_memberships tm
      on tm.tenant_id = sm.tenant_id and tm.profile_id = sm.profile_id
    join public.profiles p on p.id = sm.profile_id
    where sm.tenant_id = new.tenant_id and sm.id = new.staff_id
  loop
    insert into public.notifications (tenant_id, recipient_id, type, payload, channel)
    values (new.tenant_id, v_recipient.recipient_id, v_notification_type, v_payload, 'in_app');

    if nullif(btrim(v_recipient.email), '') is not null then
      insert into public.mail_outbox (
        tenant_id, kind, dedupe_key, recipient, recipient_name, business_name, payload
      )
      values (
        new.tenant_id,
        'appointment_event',
        v_event_key || ':' || v_recipient.recipient_id::text,
        v_recipient.email,
        v_recipient.full_name,
        v_business_name,
        v_payload
      )
      on conflict (dedupe_key) do nothing;
    end if;
  end loop;

  return new;
end;
$$;

drop trigger if exists appointment_notifications_and_mail on public.appointments;
create trigger appointment_notifications_and_mail
after insert or update of starts_at, status on public.appointments
for each row execute function public.notify_appointment_change();

revoke all on function public.notify_appointment_change() from public, anon, authenticated;

commit;
