-- finishes the customer data privacy work:
--  1. every erasure is written to a ledger kept outside the database, so an
--     erased customer can be erased again after a backup restore
--  2. a customer sign-in account that an erasure left without any business is
--     removed, and a customer can delete their own account
-- backups are kept for a fixed period and then deleted (see docs/SECURITY.md).

begin;

-- 1. the ledger bucket: private, no policies, so only the service role reaches it
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('privacy-ledger', 'privacy-ledger', false, 10240, array['application/json'])
on conflict (id) do nothing;

alter table public.customer_privacy_log add column if not exists ledgered_at timestamptz;
-- the account an erasure unlinked, until its cleanup is done (an id, cleared afterwards)
alter table public.customer_privacy_log add column if not exists unlinked_profile_id uuid;
create index if not exists customer_privacy_log_cleanup_idx
  on public.customer_privacy_log (created_at) where unlinked_profile_id is not null;
create index if not exists customer_privacy_log_unledgered_idx
  on public.customer_privacy_log (created_at) where kind = 'erasure' and ledgered_at is null;

-- 2. the erasure itself now lives in one internal function
create or replace function public.apply_customer_erasure(
  p_tenant_id uuid,
  p_customer_id uuid,
  p_check_upcoming boolean,
  p_actor uuid,
  p_replay boolean
)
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
  select * into v_customer from public.customers
  where tenant_id = p_tenant_id and id = p_customer_id
  for update;
  if not found then
    raise exception 'NOT_FOUND: customer record not found';
  end if;
  if v_customer.erased_at is not null then
    raise exception 'ERASED: this customer record was already erased';
  end if;

  if p_check_upcoming and (
    exists (
      select 1 from public.appointments a
      where a.tenant_id = p_tenant_id and a.customer_id = p_customer_id
        and a.status in ('pending_approval', 'confirmed', 'checked_in', 'in_service')
        and a.ends_at > now()
    ) or exists (
      select 1 from public.waitlist_entries w
      where w.tenant_id = p_tenant_id and w.customer_id = p_customer_id
        and w.status in ('waiting', 'notified')
    )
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

  -- a replay comes from the ledger, so it needs no new ledger entry
  insert into public.customer_privacy_log (tenant_id, customer_id, kind, performed_by, summary, ledgered_at, unlinked_profile_id)
  values (p_tenant_id, p_customer_id, 'erasure', p_actor, v_summary, case when p_replay then now() end, v_customer.profile_id);

  return v_summary;
end;
$$;
revoke all on function public.apply_customer_erasure(uuid, uuid, boolean, uuid, boolean) from public, anon, authenticated;

create or replace function public.erase_customer_data(p_tenant_id uuid, p_customer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_tenant_manager(p_tenant_id);
  return public.apply_customer_erasure(p_tenant_id, p_customer_id, true, auth.uid(), false);
end;
$$;
revoke all on function public.erase_customer_data(uuid, uuid) from public, anon;
grant execute on function public.erase_customer_data(uuid, uuid) to authenticated;

-- 3. after a restore: erase again whatever the ledger says was erased
create or replace function public.replay_customer_erasure(p_tenant_id uuid, p_customer_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'FORBIDDEN: trusted callers only';
  end if;
  if not exists (
    select 1 from public.customers c
    where c.tenant_id = p_tenant_id and c.id = p_customer_id and c.erased_at is null
  ) then
    return null;
  end if;
  return public.apply_customer_erasure(p_tenant_id, p_customer_id, false, null, true);
end;
$$;
revoke all on function public.replay_customer_erasure(uuid, uuid) from public, anon, authenticated;
grant execute on function public.replay_customer_erasure(uuid, uuid) to service_role;

-- 4. which sign-in accounts may be removed. staff, owners, applicants and platform admins never are
create or replace function public.customer_account_deletable(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = p_profile and p.role = 'customer' and p.tenant_id is null)
     and not exists (select 1 from public.tenant_memberships m where m.profile_id = p_profile)
     and not exists (select 1 from public.staff_members s where s.profile_id = p_profile)
     and not exists (select 1 from public.platform_admins a where a.user_id = p_profile)
     and not exists (select 1 from public.account_applications a where a.user_id = p_profile)
$$;
revoke all on function public.customer_account_deletable(uuid) from public, anon, authenticated;
grant execute on function public.customer_account_deletable(uuid) to service_role;

create or replace function public.customer_account_orphaned(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.customer_account_deletable(p_profile)
     and not exists (select 1 from public.customers c where c.profile_id = p_profile)
$$;
revoke all on function public.customer_account_orphaned(uuid) from public, anon, authenticated;
grant execute on function public.customer_account_orphaned(uuid) to service_role;

-- accounts waiting to be cleaned up after an erasure. only these are ever removed
create or replace function public.pending_account_cleanups(p_limit integer default 50)
returns table (log_id uuid, profile_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select l.id, l.unlinked_profile_id
    from public.customer_privacy_log l
   where l.unlinked_profile_id is not null
   order by l.created_at
   limit least(greatest(p_limit, 1), 500)
$$;
revoke all on function public.pending_account_cleanups(integer) from public, anon, authenticated;
grant execute on function public.pending_account_cleanups(integer) to service_role;

-- 5. a customer deleting their own account: personal data goes from every business first
create or replace function public.erase_own_customer_data(p_profile uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_count integer := 0;
begin
  if coalesce(auth.role(), '') <> 'service_role' and session_user not in ('postgres', 'supabase_admin') then
    raise exception 'FORBIDDEN: trusted callers only';
  end if;
  if not public.customer_account_deletable(p_profile) then
    raise exception 'NOT_ELIGIBLE: this account cannot be deleted here';
  end if;
  for v_row in
    select c.tenant_id, c.id from public.customers c
    where c.profile_id = p_profile and c.erased_at is null
  loop
    perform public.apply_customer_erasure(v_row.tenant_id, v_row.id, true, p_profile, false);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.erase_own_customer_data(uuid) from public, anon, authenticated;
grant execute on function public.erase_own_customer_data(uuid) to service_role;

-- 6. the scheduled job also wakes the app for the ledger and for account cleanups
create or replace function public.call_mail_sender()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  -- the app is only woken when something is waiting
  if not exists (select 1 from public.notification_outbox o where o.status = 'pending' and o.next_attempt_at <= now())
     and not exists (select 1 from public.mail_outbox m where m.status = 'pending' and m.next_attempt_at <= now())
     and not exists (select 1 from public.abandoned_uploads(1))
     and not exists (select 1 from public.customer_privacy_log l where l.kind = 'erasure' and l.ledgered_at is null)
     and not exists (select 1 from public.customer_privacy_log l where l.unlinked_profile_id is not null) then
    return null;
  end if;

  select s.decrypted_secret into v_url from vault.decrypted_secrets s where s.name = 'mail_sender_url';
  select s.decrypted_secret into v_secret from vault.decrypted_secrets s where s.name = 'mail_sender_secret';
  if v_url is null or v_secret is null then
    return null;
  end if;

  return net.http_get(
    url := v_url,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 60000
  );
end;
$$;

commit;

notify pgrst, 'reload schema';
