-- customer notes can be edited and deleted by the right people, and customer
-- personal data can be exported and erased (philippine data privacy act).
-- erasure anonymises the customer record and keeps payments and appointments
-- so the financial and bir records stay intact.

begin;

-- 1. manager guard: owner or admin of the business (or a platform admin)
create or replace function public.assert_tenant_manager(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
begin
  if coalesce(auth.role(), '') = 'service_role' or session_user in ('postgres', 'supabase_admin') then
    return;
  end if;
  if v_caller is null then
    raise exception 'UNAUTHORIZED: sign in required';
  end if;
  if public.is_platform_admin() then
    return;
  end if;
  if exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = p_tenant_id and tm.profile_id = v_caller and tm.role in ('owner', 'admin')
  ) then
    return;
  end if;
  raise exception 'FORBIDDEN: owner or admin access required';
end;
$$;
revoke all on function public.assert_tenant_manager(uuid) from public, anon;
grant execute on function public.assert_tenant_manager(uuid) to authenticated;

-- 2. customers: an erased record is final
alter table public.customers add column if not exists erased_at timestamptz;

create or replace function public.customers_block_erased_changes()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.erased_at is not null then
    raise exception 'ERASED: this customer record was erased and cannot be changed';
  end if;
  return new;
end;
$$;
drop trigger if exists customers_block_erased_changes on public.customers;
create trigger customers_block_erased_changes
  before update on public.customers
  for each row execute function public.customers_block_erased_changes();

-- 3. notes: edit marker, tighter policies, nothing new on erased customers
alter table public.customer_notes add column if not exists edited_at timestamptz;

create or replace function public.customer_notes_before_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if exists (
      select 1 from public.customers c
      where c.tenant_id = new.tenant_id and c.id = new.customer_id and c.erased_at is not null
    ) then
      raise exception 'ERASED: this customer record was erased and cannot be changed';
    end if;
  elsif new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists customer_notes_before_write on public.customer_notes;
create trigger customer_notes_before_write
  before insert or update on public.customer_notes
  for each row execute function public.customer_notes_before_write();

drop policy if exists customer_notes_operational_manage on public.customer_notes;
drop policy if exists customer_notes_operational_select on public.customer_notes;
drop policy if exists customer_notes_operational_insert on public.customer_notes;
drop policy if exists customer_notes_author_update on public.customer_notes;
drop policy if exists customer_notes_author_or_manager_delete on public.customer_notes;

create policy customer_notes_operational_select on public.customer_notes
for select to authenticated
using (
  public.is_platform_admin()
  or exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = customer_notes.tenant_id and tm.profile_id = auth.uid()
      and tm.role in ('owner', 'admin', 'receptionist', 'staff')
  )
);

create policy customer_notes_operational_insert on public.customer_notes
for insert to authenticated
with check (
  author_id = auth.uid()
  and exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = customer_notes.tenant_id and tm.profile_id = auth.uid()
      and tm.role in ('owner', 'admin', 'receptionist', 'staff')
  )
);

-- only the person who wrote a note can change it
create policy customer_notes_author_update on public.customer_notes
for update to authenticated
using (
  author_id = auth.uid()
  and exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = customer_notes.tenant_id and tm.profile_id = auth.uid()
      and tm.role in ('owner', 'admin', 'receptionist', 'staff')
  )
)
with check (author_id = auth.uid());

-- the author or an owner / admin can remove a note
create policy customer_notes_author_or_manager_delete on public.customer_notes
for delete to authenticated
using (
  public.is_platform_admin()
  or exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = customer_notes.tenant_id and tm.profile_id = auth.uid()
      and (tm.role in ('owner', 'admin') or (tm.role in ('receptionist', 'staff') and customer_notes.author_id = auth.uid()))
  )
);

revoke update on public.customer_notes from authenticated;
grant update (body) on public.customer_notes to authenticated;

-- 4. record of privacy requests handled. holds ids and counts only, no personal data
create table if not exists public.customer_privacy_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  customer_id uuid references public.customers(id) on delete set null,
  kind text not null check (kind in ('export', 'erasure')),
  performed_by uuid references public.profiles(id) on delete set null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists customer_privacy_log_customer_idx
  on public.customer_privacy_log (tenant_id, customer_id, created_at desc);
alter table public.customer_privacy_log enable row level security;
drop policy if exists customer_privacy_log_manager_read on public.customer_privacy_log;
create policy customer_privacy_log_manager_read on public.customer_privacy_log
for select to authenticated
using (
  public.is_platform_admin()
  or exists (
    select 1 from public.tenant_memberships tm
    where tm.tenant_id = customer_privacy_log.tenant_id and tm.profile_id = auth.uid()
      and tm.role in ('owner', 'admin')
  )
);
revoke all on public.customer_privacy_log from anon, authenticated;
grant select on public.customer_privacy_log to authenticated;

-- 5. export: everything held about one customer, for a data access request
create or replace function public.export_customer_data(p_tenant_id uuid, p_customer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer public.customers%rowtype;
  v_result jsonb;
begin
  perform public.assert_tenant_manager(p_tenant_id);

  select * into v_customer from public.customers
  where tenant_id = p_tenant_id and id = p_customer_id;
  if not found then
    raise exception 'NOT_FOUND: customer record not found';
  end if;
  if v_customer.erased_at is not null then
    raise exception 'ERASED: this customer record was erased';
  end if;

  v_result := jsonb_build_object(
    'generated_at', now(),
    'customer', jsonb_build_object(
      'id', v_customer.id,
      'full_name', v_customer.full_name,
      'email', v_customer.email,
      'phone', v_customer.phone,
      'birthday', v_customer.birthday,
      'marketing_opt_in', v_customer.marketing_opt_in,
      'has_account', v_customer.profile_id is not null,
      'created_at', v_customer.created_at,
      'archived_at', v_customer.archived_at
    ),
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', n.id, 'body', n.body, 'created_at', n.created_at, 'edited_at', n.edited_at
      ) order by n.created_at)
      from public.customer_notes n
      where n.tenant_id = p_tenant_id and n.customer_id = p_customer_id
    ), '[]'::jsonb),
    'appointments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id,
        'starts_at', a.starts_at,
        'ends_at', a.ends_at,
        'status', a.status,
        'source', a.source,
        'notes', a.notes,
        'cancellation_reason', a.cancellation_reason,
        'total_cents', a.total_cents,
        'paid_cents', a.paid_cents,
        'payment_status', a.payment_status,
        'created_at', a.created_at,
        'services', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', coalesce(s.item_name, sv.name),
            'type', s.line_type,
            'price_cents', s.price_cents,
            'duration_minutes', s.duration_minutes
          ))
          from public.appointment_services s
          left join public.services sv on sv.id = s.service_id
          where s.tenant_id = a.tenant_id and s.appointment_id = a.id
        ), '[]'::jsonb)
      ) order by a.starts_at)
      from public.appointments a
      where a.tenant_id = p_tenant_id and a.customer_id = p_customer_id
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'appointment_id', p.appointment_id,
        'amount_cents', p.amount_cents,
        'net_cents', p.net_cents,
        'vat_cents', p.vat_cents,
        'method', p.method,
        'status', p.status,
        'reference_number', p.reference_number,
        'notes', p.notes,
        'paid_at', p.paid_at,
        'refunded_at', p.refunded_at,
        'voided_at', p.voided_at,
        'created_at', p.created_at
      ) order by p.created_at)
      from public.payments p
      where p.tenant_id = p_tenant_id and p.customer_id = p_customer_id
    ), '[]'::jsonb),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'rating', r.rating, 'comment', r.comment, 'status', r.status, 'created_at', r.created_at
      ) order by r.created_at)
      from public.reviews r
      where r.tenant_id = p_tenant_id and r.customer_id = p_customer_id
    ), '[]'::jsonb),
    'waitlist', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', w.id,
        'joined_at', w.joined_at,
        'status', w.status,
        'guest_name', w.guest_name,
        'guest_phone', w.guest_phone,
        'notes', w.notes
      ) order by w.joined_at)
      from public.waitlist_entries w
      where w.tenant_id = p_tenant_id and w.customer_id = p_customer_id
    ), '[]'::jsonb),
    'invitations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id,
        'email', i.email,
        'status', i.status,
        'sent_at', i.sent_at,
        'expires_at', i.expires_at,
        'accepted_at', i.accepted_at,
        'canceled_at', i.canceled_at
      ) order by i.sent_at)
      from public.customer_invitations i
      where i.tenant_id = p_tenant_id and i.customer_id = p_customer_id
    ), '[]'::jsonb)
  );

  insert into public.customer_privacy_log (tenant_id, customer_id, kind, performed_by, summary)
  values (p_tenant_id, p_customer_id, 'export', auth.uid(), jsonb_build_object(
    'notes', jsonb_array_length(v_result -> 'notes'),
    'appointments', jsonb_array_length(v_result -> 'appointments'),
    'payments', jsonb_array_length(v_result -> 'payments'),
    'reviews', jsonb_array_length(v_result -> 'reviews'),
    'waitlist', jsonb_array_length(v_result -> 'waitlist'),
    'invitations', jsonb_array_length(v_result -> 'invitations')
  ));

  return v_result;
end;
$$;
revoke all on function public.export_customer_data(uuid, uuid) from public, anon;
grant execute on function public.export_customer_data(uuid, uuid) to authenticated;

-- 6. erasure: remove personal data, keep the money trail
create or replace function public.erase_customer_data(p_tenant_id uuid, p_customer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer public.customers%rowtype;
  v_notes integer := 0;
  v_invitations integer := 0;
  v_appointments integer := 0;
  v_payments integer := 0;
  v_reviews integer := 0;
  v_waitlist integer := 0;
  v_mail integer := 0;
  v_notifications integer := 0;
  v_summary jsonb;
begin
  perform public.assert_tenant_manager(p_tenant_id);

  select * into v_customer from public.customers
  where tenant_id = p_tenant_id and id = p_customer_id
  for update;
  if not found then
    raise exception 'NOT_FOUND: customer record not found';
  end if;
  if v_customer.erased_at is not null then
    raise exception 'ERASED: this customer record was already erased';
  end if;

  if exists (
    select 1 from public.appointments a
    where a.tenant_id = p_tenant_id and a.customer_id = p_customer_id
      and a.status in ('pending_approval', 'confirmed', 'checked_in', 'in_service')
      and a.ends_at > now()
  ) or exists (
    select 1 from public.waitlist_entries w
    where w.tenant_id = p_tenant_id and w.customer_id = p_customer_id
      and w.status in ('waiting', 'notified')
  ) then
    raise exception 'UPCOMING: cancel or finish the upcoming appointments and waitlist entries first';
  end if;

  delete from public.customer_notes where tenant_id = p_tenant_id and customer_id = p_customer_id;
  get diagnostics v_notes = row_count;

  delete from public.customer_invitations where tenant_id = p_tenant_id and customer_id = p_customer_id;
  get diagnostics v_invitations = row_count;

  update public.appointments
     set notes = null, cancellation_reason = null
   where tenant_id = p_tenant_id and customer_id = p_customer_id
     and (notes is not null or cancellation_reason is not null);
  get diagnostics v_appointments = row_count;

  update public.payments set notes = null
   where tenant_id = p_tenant_id and customer_id = p_customer_id and notes is not null;
  get diagnostics v_payments = row_count;

  update public.reviews set comment = null
   where tenant_id = p_tenant_id and customer_id = p_customer_id and comment is not null;
  get diagnostics v_reviews = row_count;

  update public.waitlist_entries set guest_name = null, guest_phone = null, notes = null
   where tenant_id = p_tenant_id and customer_id = p_customer_id
     and (guest_name is not null or guest_phone is not null or notes is not null);
  get diagnostics v_waitlist = row_count;

  -- emails already queued are dropped, sent ones lose the address and content
  if v_customer.email is not null then
    delete from public.mail_outbox
     where tenant_id = p_tenant_id and lower(recipient) = lower(v_customer.email) and status <> 'sent';
    update public.mail_outbox
       set recipient = 'erased@invalid', recipient_name = null, payload = '{}'::jsonb
     where tenant_id = p_tenant_id and lower(recipient) = lower(v_customer.email);
    get diagnostics v_mail = row_count;
  end if;

  update public.notification_outbox set payload = '{}'::jsonb
   where tenant_id = p_tenant_id and customer_id = p_customer_id and payload <> '{}'::jsonb;

  if v_customer.profile_id is not null then
    delete from public.notifications
     where tenant_id = p_tenant_id and recipient_id = v_customer.profile_id;
    get diagnostics v_notifications = row_count;
  end if;

  update public.customers
     set full_name = 'Erased customer',
         email = null,
         phone = null,
         birthday = null,
         marketing_opt_in = false,
         profile_id = null,
         archived_at = coalesce(archived_at, now()),
         erased_at = now()
   where tenant_id = p_tenant_id and id = p_customer_id;

  v_summary := jsonb_build_object(
    'notes_deleted', v_notes,
    'invitations_deleted', v_invitations,
    'appointments_scrubbed', v_appointments,
    'payments_scrubbed', v_payments,
    'reviews_scrubbed', v_reviews,
    'waitlist_scrubbed', v_waitlist,
    'emails_scrubbed', v_mail,
    'notifications_deleted', v_notifications
  );

  insert into public.customer_privacy_log (tenant_id, customer_id, kind, performed_by, summary)
  values (p_tenant_id, p_customer_id, 'erasure', auth.uid(), v_summary);

  return v_summary;
end;
$$;
revoke all on function public.erase_customer_data(uuid, uuid) from public, anon;
grant execute on function public.erase_customer_data(uuid, uuid) to authenticated;

commit;
