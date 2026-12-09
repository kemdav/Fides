-- ============================================================
-- Fides: appointment email for people who book without an account
-- ============================================================

begin;

-- ---------------------------------------------------------------------------
-- a returning guest is matched by email only. matching the phone number too
-- sent the booking, and its check-in code, to someone else's address
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_public_booking(
  p_tenant_id           uuid,
  p_service_id          uuid,
  p_extra_service_ids   uuid[] DEFAULT '{}'::uuid[],
  p_addon_ids           uuid[] DEFAULT '{}'::uuid[],
  p_staff_id            uuid DEFAULT NULL,
  p_starts_at           timestamptz DEFAULT NULL,
  p_customer_name       text DEFAULT '',
  p_customer_email      text DEFAULT '',
  p_customer_phone      text DEFAULT '',
  p_notes               text DEFAULT NULL,
  p_customer_profile_id uuid DEFAULT NULL
)
RETURNS TABLE (
  appointment_id         uuid,
  status                 public.appointment_status,
  starts_at              timestamptz,
  ends_at                timestamptz,
  staff_id               uuid,
  staff_name             text,
  total_cents            integer,
  total_duration_minutes integer,
  buffer_minutes         integer,
  timezone               text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_tenant_timezone          text;
  v_auto_confirm             boolean := false;
  v_lead_minutes             integer := 0;
  v_max_advance_days         integer := 60;
  v_default_buffer_minutes   integer := 0;
  v_staff_assignment_mode    text := 'any_available';
  v_service_ids              uuid[];
  v_addon_ids                uuid[];
  v_service_count            integer := 0;
  v_addon_count              integer := 0;
  v_total_duration_minutes   integer := 0;
  v_total_cents              integer := 0;
  v_max_service_buffer       integer := 0;
  v_effective_buffer         integer := 0;
  v_buffer_interval          interval;
  v_ends_at                  timestamptz;
  v_today_local              date;
  v_start_local_date         date;
  v_end_local_date           date;
  v_eligible_staff_ids       uuid[];
  v_candidate_staff          record;
  v_assigned_staff_id        uuid;
  v_assigned_staff_name      text;
  v_customer_id              uuid;
  v_clean_name               text := btrim(coalesce(p_customer_name, ''));
  v_clean_email              text := nullif(lower(btrim(coalesce(p_customer_email, ''))), '');
  v_clean_phone              text := nullif(btrim(coalesce(p_customer_phone, '')), '');
  v_clean_notes              text := nullif(btrim(coalesce(p_notes, '')), '');
  v_appointment_id           uuid;
  v_initial_status           public.appointment_status;
BEGIN
  IF p_starts_at IS NULL THEN
    RAISE EXCEPTION 'INVALID_TIME: Choose a valid appointment time.';
  END IF;

  IF v_clean_name = '' OR v_clean_email IS NULL OR v_clean_phone IS NULL THEN
    RAISE EXCEPTION 'VALIDATION_ERROR: Customer name, email, and phone number are required.';
  END IF;

  -- Lock tenant row to guarantee active status and serialize plan quota checks
  SELECT coalesce(nullif(btrim(t.timezone), ''), 'Asia/Manila')
  INTO v_tenant_timezone
  FROM public.tenants t
  WHERE t.id = p_tenant_id
    AND t.status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'UNAVAILABLE: This business is not accepting online bookings right now.';
  END IF;

  SELECT
    coalesce(ts.auto_confirm, false),
    greatest(0, coalesce(ts.booking_lead_time_minutes, 0)),
    greatest(0, coalesce(ts.max_advance_days, 60)),
    greatest(0, coalesce(ts.default_buffer_minutes, 0)),
    CASE
      WHEN ts.staff_assignment_mode = 'specific_staff' THEN 'specific_staff'
      ELSE 'any_available'
    END
  INTO
    v_auto_confirm,
    v_lead_minutes,
    v_max_advance_days,
    v_default_buffer_minutes,
    v_staff_assignment_mode
  FROM public.tenant_settings ts
  WHERE ts.tenant_id = p_tenant_id;

  -- Deduplicate requested services (primary + optional extras)
  SELECT coalesce(array_agg(DISTINCT s_id), '{}'::uuid[])
  INTO v_service_ids
  FROM unnest(ARRAY[p_service_id] || coalesce(p_extra_service_ids, '{}'::uuid[])) AS s_id
  WHERE s_id IS NOT NULL;

  IF coalesce(cardinality(v_service_ids), 0) = 0 THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Choose a valid service.';
  END IF;

  SELECT
    count(*)::integer,
    coalesce(sum(greatest(1, s.duration_minutes)), 0)::integer,
    coalesce(sum(greatest(0, s.price_cents)), 0)::integer,
    coalesce(max(greatest(0, coalesce(s.buffer_minutes, 0))), 0)::integer
  INTO
    v_service_count,
    v_total_duration_minutes,
    v_total_cents,
    v_max_service_buffer
  FROM public.services s
  WHERE s.tenant_id = p_tenant_id
    AND s.id = ANY(v_service_ids)
    AND s.active = true
    AND s.is_archived = false;

  IF v_service_count <> cardinality(v_service_ids) THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: One or more selected services are no longer available.';
  END IF;

  -- Validate optional add-ons and include duration/pricing snapshot
  SELECT coalesce(array_agg(DISTINCT a_id), '{}'::uuid[])
  INTO v_addon_ids
  FROM unnest(coalesce(p_addon_ids, '{}'::uuid[])) AS a_id
  WHERE a_id IS NOT NULL;

  IF coalesce(cardinality(v_addon_ids), 0) > 0 THEN
    SELECT
      count(*)::integer,
      v_total_duration_minutes + coalesce(sum(greatest(0, a.duration_minutes)), 0)::integer,
      v_total_cents + coalesce(sum(greatest(0, a.price_cents)), 0)::integer
    INTO
      v_addon_count,
      v_total_duration_minutes,
      v_total_cents
    FROM public.service_addons a
    WHERE a.tenant_id = p_tenant_id
      AND a.id = ANY(v_addon_ids)
      AND a.active = true
      AND a.is_archived = false
      AND (
        NOT EXISTS (
          SELECT 1 FROM public.service_addon_links sal
          WHERE sal.tenant_id = p_tenant_id
            AND sal.addon_id = a.id
        )
        OR EXISTS (
          SELECT 1 FROM public.service_addon_links sal
          WHERE sal.tenant_id = p_tenant_id
            AND sal.addon_id = a.id
            AND sal.service_id = ANY(v_service_ids)
        )
      );

    IF v_addon_count <> cardinality(v_addon_ids) THEN
      RAISE EXCEPTION 'SERVICE_UNAVAILABLE: One or more selected add-ons are no longer available for this service.';
    END IF;
  END IF;

  IF v_total_duration_minutes <= 0 THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Selected service has no bookable duration.';
  END IF;

  v_effective_buffer := greatest(v_max_service_buffer, v_default_buffer_minutes);
  v_buffer_interval := pg_catalog.make_interval(mins => v_effective_buffer);
  v_ends_at := p_starts_at + pg_catalog.make_interval(mins => v_total_duration_minutes);

  -- Enforce booking lead time and max advance window in the tenant's timezone
  IF p_starts_at < now() + pg_catalog.make_interval(mins => v_lead_minutes) THEN
    RAISE EXCEPTION 'LEAD_TIME_VIOLATION: This time does not meet the minimum advance notice requirement.';
  END IF;

  v_today_local := (now() AT TIME ZONE v_tenant_timezone)::date;
  v_start_local_date := (p_starts_at AT TIME ZONE v_tenant_timezone)::date;
  v_end_local_date := ((v_ends_at - interval '1 millisecond') AT TIME ZONE v_tenant_timezone)::date;

  IF v_start_local_date < v_today_local OR v_start_local_date > v_today_local + v_max_advance_days THEN
    RAISE EXCEPTION 'OUTSIDE_BOOKING_WINDOW: This date is outside the business booking window.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.business_closures bc
    WHERE bc.tenant_id = p_tenant_id
      AND bc.starts_at < v_ends_at
      AND bc.ends_at > p_starts_at
  ) THEN
    RAISE EXCEPTION 'OUTSIDE_BOOKING_WINDOW: The business is closed during the selected time.';
  END IF;

  -- Determine active eligible staff meeting skill requirements for all selected services
  SELECT coalesce(array_agg(sm.id ORDER BY sm.sort_order ASC, sm.created_at ASC, sm.id ASC), '{}'::uuid[])
  INTO v_eligible_staff_ids
  FROM public.staff_members sm
  WHERE sm.tenant_id = p_tenant_id
    AND sm.active = true
    AND (
      coalesce(nullif(btrim(sm.title), ''), '') = ''
      OR sm.title !~* '\m(admin|administrat\w*|manage\w*|owner|front desk|reception\w*|coordinator|cashier|accountant|secretary|assistant manager)\M'
    )
    AND NOT EXISTS (
      SELECT 1
      FROM unnest(v_service_ids) AS req_svc_id
      WHERE EXISTS (
        SELECT 1
        FROM public.staff_service_skills sss_any
        WHERE sss_any.tenant_id = p_tenant_id
          AND sss_any.service_id = req_svc_id
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.staff_service_skills sss_match
        WHERE sss_match.tenant_id = p_tenant_id
          AND sss_match.service_id = req_svc_id
          AND sss_match.staff_id = sm.id
      )
    );

  IF v_staff_assignment_mode = 'specific_staff' AND p_staff_id IS NULL AND coalesce(cardinality(v_eligible_staff_ids), 0) > 0 THEN
    RAISE EXCEPTION 'STAFF_UNAVAILABLE: Please select a specific staff member for this service.';
  END IF;

  IF p_staff_id IS NOT NULL AND NOT (p_staff_id = ANY(v_eligible_staff_ids)) THEN
    RAISE EXCEPTION 'STAFF_UNAVAILABLE: The selected staff member is unavailable for this service.';
  END IF;

  IF coalesce(cardinality(v_eligible_staff_ids), 0) = 0 THEN
    RAISE EXCEPTION 'STAFF_UNAVAILABLE: No eligible staff members are configured for this service.';
  END IF;

  -- Iterate either requested staff member or eligible active staff in deterministic order
  FOR v_candidate_staff IN
    SELECT sm.id, sm.full_name
    FROM unnest(
      CASE
        WHEN p_staff_id IS NOT NULL THEN ARRAY[p_staff_id]
        ELSE v_eligible_staff_ids
      END
    ) WITH ORDINALITY AS ord(staff_id, pos)
    JOIN public.staff_members sm
      ON sm.id = ord.staff_id
     AND sm.tenant_id = p_tenant_id
    ORDER BY ord.pos
  LOOP
    -- Skip staff on approved leave covering either local start or end date
    IF EXISTS (
      SELECT 1
      FROM public.leaves lv
      WHERE lv.tenant_id = p_tenant_id
        AND lv.staff_id = v_candidate_staff.id
        AND lv.approved = true
        AND lv.starts_on <= v_end_local_date
        AND lv.ends_on >= v_start_local_date
    ) THEN
      CONTINUE;
    END IF;

    -- Serialize concurrent online/walk-in/reschedule bookings per staff member
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(p_tenant_id::text || ':' || v_candidate_staff.id::text)
    );

    -- Check breaks inside shifts covering the slot
    IF EXISTS (
      SELECT 1
      FROM public.shifts sh
      JOIN public.breaks br ON br.shift_id = sh.id AND br.tenant_id = sh.tenant_id
      WHERE sh.tenant_id = p_tenant_id
        AND sh.staff_id = v_candidate_staff.id
        AND br.starts_at < v_ends_at
        AND br.ends_at > p_starts_at
    ) THEN
      CONTINUE;
    END IF;

    -- Check buffered conflict against active appointments
    IF NOT EXISTS (
      SELECT 1
      FROM public.appointments other
      WHERE other.tenant_id = p_tenant_id
        AND other.status IN ('pending_approval', 'confirmed', 'checked_in', 'in_service')
        AND other.starts_at < (v_ends_at + v_buffer_interval)
        AND (other.ends_at + v_buffer_interval) > p_starts_at
        AND (
          other.staff_id = v_candidate_staff.id
          OR EXISTS (
            SELECT 1
            FROM public.appointment_services aps
            WHERE aps.tenant_id = p_tenant_id
              AND aps.appointment_id = other.id
              AND aps.staff_id = v_candidate_staff.id
          )
        )
    ) THEN
      v_assigned_staff_id := v_candidate_staff.id;
      v_assigned_staff_name := v_candidate_staff.full_name;
      EXIT;
    END IF;
  END LOOP;

  IF v_assigned_staff_id IS NULL THEN
    RAISE EXCEPTION 'SLOT_TAKEN: That time slot is no longer available. Please choose another time.';
  END IF;

  -- Resolve or create customer record cleanly
  IF p_customer_profile_id IS NOT NULL THEN
    INSERT INTO public.customers (
      tenant_id,
      profile_id,
      full_name,
      email,
      phone
    )
    VALUES (
      p_tenant_id,
      p_customer_profile_id,
      v_clean_name,
      v_clean_email,
      v_clean_phone
    )
    ON CONFLICT ON CONSTRAINT customers_tenant_profile_key DO UPDATE
    SET
      full_name = EXCLUDED.full_name,
      email = coalesce(EXCLUDED.email, public.customers.email),
      phone = coalesce(EXCLUDED.phone, public.customers.phone)
    RETURNING id INTO v_customer_id;
  ELSE
    SELECT c.id
    INTO v_customer_id
    FROM public.customers c
    WHERE c.tenant_id = p_tenant_id
      AND c.profile_id IS NULL
      AND c.archived_at IS NULL
      AND lower(c.email) = v_clean_email
    ORDER BY c.created_at ASC
    LIMIT 1;

    IF v_customer_id IS NULL THEN
      INSERT INTO public.customers (
        tenant_id,
        full_name,
        email,
        phone
      )
      VALUES (
        p_tenant_id,
        v_clean_name,
        v_clean_email,
        v_clean_phone
      )
      RETURNING id INTO v_customer_id;
    END IF;
  END IF;

  v_initial_status := CASE
    WHEN v_auto_confirm THEN 'confirmed'::public.appointment_status
    ELSE 'pending_approval'::public.appointment_status
  END;

  INSERT INTO public.appointments (
    tenant_id,
    customer_id,
    staff_id,
    source,
    status,
    starts_at,
    ends_at,
    timezone,
    notes,
    total_cents,
    created_by
  )
  VALUES (
    p_tenant_id,
    v_customer_id,
    v_assigned_staff_id,
    'online'::public.booking_source,
    v_initial_status,
    p_starts_at,
    v_ends_at,
    v_tenant_timezone,
    v_clean_notes,
    v_total_cents,
    p_customer_profile_id
  )
  RETURNING id INTO v_appointment_id;

  INSERT INTO public.appointment_services (
    tenant_id,
    appointment_id,
    service_id,
    staff_id,
    price_cents,
    duration_minutes
  )
  SELECT
    p_tenant_id,
    v_appointment_id,
    s.id,
    v_assigned_staff_id,
    greatest(0, s.price_cents),
    greatest(1, s.duration_minutes)
  FROM public.services s
  WHERE s.tenant_id = p_tenant_id
    AND s.id = ANY(v_service_ids);

  RETURN QUERY
  SELECT
    v_appointment_id,
    v_initial_status,
    p_starts_at,
    v_ends_at,
    v_assigned_staff_id,
    v_assigned_staff_name,
    v_total_cents,
    v_total_duration_minutes,
    v_effective_buffer,
    v_tenant_timezone;
END;
$$;

-- ---------------------------------------------------------------------------
-- the outbox can address a customer record that has no account
-- ---------------------------------------------------------------------------
alter table public.notification_outbox alter column recipient_id drop not null;
alter table public.notification_outbox
  add column if not exists customer_id uuid references public.customers (id) on delete cascade;
alter table public.notification_outbox
  add constraint notification_outbox_recipient_check check (
    recipient_id is not null or (customer_id is not null and audience = 'customer')
  );
create index if not exists notification_outbox_customer_idx on public.notification_outbox (customer_id);

-- nothing is queued for someone with an account: emit_notification already did
create or replace function public.emit_guest_email(p_tenant_id uuid, p_customer_id uuid, p_type text, p_payload jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notification_outbox (tenant_id, customer_id, audience, type, payload)
  select p_tenant_id, c.id, 'customer', p_type, p_payload
  from public.customers c
  where c.tenant_id = p_tenant_id and c.id = p_customer_id
    and c.profile_id is null and c.archived_at is null and nullif(btrim(c.email), '') is not null
$$;

create or replace function public.notify_guest_appointment_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_payload jsonb;
  v_moved boolean := false;
begin
  select c.full_name into v_name
  from public.customers c where c.tenant_id = new.tenant_id and c.id = new.customer_id;
  v_payload := jsonb_build_object(
    'appointmentId', new.id, 'customerName', v_name, 'startsAt', new.starts_at, 'timezone', new.timezone
  );

  if tg_op = 'INSERT' then
    if new.status in ('pending_approval', 'confirmed') and new.starts_at > now() then
      perform public.emit_guest_email(new.tenant_id, new.customer_id,
        case when new.status = 'pending_approval' then 'booking_received' else 'booking_confirmed' end, v_payload);
    end if;
    return null;
  end if;

  if new.starts_at is distinct from old.starts_at then
    v_moved := true;
    perform public.emit_guest_email(new.tenant_id, new.customer_id, 'booking_rescheduled', v_payload);
  end if;

  if new.status is distinct from old.status then
    if new.status = 'cancelled' then
      perform public.emit_guest_email(new.tenant_id, new.customer_id, 'booking_cancelled', v_payload);
    elsif new.status = 'confirmed' and old.status = 'pending_approval' and not v_moved then
      perform public.emit_guest_email(new.tenant_id, new.customer_id, 'booking_confirmed', v_payload);
    elsif new.status = 'rejected' then
      perform public.emit_guest_email(new.tenant_id, new.customer_id, 'booking_rejected', v_payload);
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists appointments_notify_guest on public.appointments;
create trigger appointments_notify_guest after insert or update of status, starts_at on public.appointments
for each row execute function public.notify_guest_appointment_change();

create or replace function public.notify_guest_waitlist_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.emit_guest_email(new.tenant_id, new.customer_id, 'waitlist_slot',
    jsonb_build_object('entryId', new.id));
  return null;
end;
$$;

drop trigger if exists waitlist_notify_guest on public.waitlist_entries;
create trigger waitlist_notify_guest after update of status on public.waitlist_entries
for each row when (old.status is distinct from new.status and new.status = 'notified')
execute function public.notify_guest_waitlist_change();

-- ---------------------------------------------------------------------------
-- reminders reach guests too
-- ---------------------------------------------------------------------------
create or replace function public.send_booking_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_due record;
  v_payload jsonb;
  v_count integer := 0;
begin
  for v_due in
    with due as (
      insert into public.appointment_reminders (appointment_id, starts_at)
      select a.id, a.starts_at
      from public.appointments a
      join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
      join public.tenants t on t.id = a.tenant_id and t.status = 'active'
      where (c.profile_id is not null or nullif(btrim(c.email), '') is not null)
        and a.status = 'confirmed'
        and a.starts_at > now()
        and a.starts_at <= now() + interval '24 hours'
      on conflict do nothing
      returning appointment_id
    )
    select a.id, a.tenant_id, a.starts_at, a.timezone, c.id as customer_id, c.full_name, c.profile_id
    from due
    join public.appointments a on a.id = due.appointment_id
    join public.customers c on c.tenant_id = a.tenant_id and c.id = a.customer_id
  loop
    v_payload := jsonb_build_object('appointmentId', v_due.id, 'customerName', v_due.full_name, 'startsAt', v_due.starts_at, 'timezone', v_due.timezone);
    if v_due.profile_id is null then
      perform public.emit_guest_email(v_due.tenant_id, v_due.customer_id, 'booking_reminder', v_payload);
    else
      perform public.emit_notification(v_due.tenant_id, 'customer', 'booking_reminder', v_payload, array[v_due.profile_id]);
    end if;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- sending: now also says which rows are guests
-- ---------------------------------------------------------------------------
drop function if exists public.claim_notification_deliveries(integer);

create function public.claim_notification_deliveries(p_limit integer)
returns table (
  id uuid, tenant_id uuid, audience text, type text, payload jsonb, attempts integer,
  destination text, recipient_name text, business_name text, business_slug text, guest boolean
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
       or not case
         when o.recipient_id is null then
           exists (select 1 from public.customers c
                   where c.tenant_id = o.tenant_id and c.id = o.customer_id
                     and c.archived_at is null and nullif(btrim(c.email), '') is not null)
         when o.audience = 'team' then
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
  select c.id, c.tenant_id, c.audience, c.type, c.payload, c.attempts,
         coalesce(p.email, g.email), coalesce(p.full_name, g.full_name), t.name, t.slug::text,
         c.recipient_id is null
  from claimed c
  left join public.profiles p on p.id = c.recipient_id
  left join public.customers g on g.id = c.customer_id and g.tenant_id = c.tenant_id
  join public.tenants t on t.id = c.tenant_id;
end;
$$;

revoke all on function public.emit_guest_email(uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.notify_guest_appointment_change() from public, anon, authenticated;
revoke all on function public.notify_guest_waitlist_change() from public, anon, authenticated;
revoke all on function public.claim_notification_deliveries(integer) from public, anon, authenticated;
grant execute on function public.claim_notification_deliveries(integer) to service_role;

commit;
