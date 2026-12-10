-- qa fixes for customer privacy:
-- 1. registered customers hold a customer membership, and seeded ones a home business on their profile,
--    so neither may block deleting their own account. any other role still does
-- 2. customers.address (added on main) is exported and cleared on erasure
-- 3. an erasure also removes that business's customer membership, so a cleaned up account is not left linked

-- 1.
create or replace function public.customer_account_deletable(p_profile uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles p where p.id = p_profile and p.role = 'customer')
     and not exists (select 1 from public.tenant_memberships m where m.profile_id = p_profile and m.role <> 'customer')
     and not exists (select 1 from public.staff_members s where s.profile_id = p_profile)
     and not exists (select 1 from public.platform_admins a where a.user_id = p_profile)
     and not exists (select 1 from public.account_applications a where a.user_id = p_profile)
$$;


-- 2. and 3.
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
    -- the account no longer belongs to this business as a customer; other roles are kept
    delete from public.tenant_memberships
     where tenant_id = p_tenant_id and profile_id = v_customer.profile_id and role = 'customer';
  end if;

  update public.customers
     set full_name = 'Erased customer',
         email = null,
         phone = null,
         birthday = null,
         address = null,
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
      'address', v_customer.address,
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

