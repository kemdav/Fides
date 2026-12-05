-- Enforce configured tenant_settings booking rules atomically in SQL RPCs (CPG-228)
-- Includes:
--   1. public.create_public_booking: auto_confirm, lead time, max advance window,
--      default buffer, staff_assignment_mode, slot interval alignment / overlap locks
--   2. public.cancel_customer_appointment: cancellation_window_hours + customer ownership
--   3. public.reschedule_customer_appointment: reschedule_window_hours, lead time,
--      max advance window, default buffer, customer ownership
--   4. Updated public.reschedule_appointment, create_walkin_appointment_safe,
--      convert_waitlist_entry_to_appointment: enforce default_buffer_minutes + timezone

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Online booking creation RPC (invoked by rate-limited server actions)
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
      AND (
        (v_clean_email IS NOT NULL AND lower(c.email) = v_clean_email)
        OR (v_clean_phone IS NOT NULL AND c.phone = v_clean_phone)
      )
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

REVOKE ALL ON FUNCTION public.create_public_booking(
  uuid, uuid, uuid[], uuid[], uuid, timestamptz, text, text, text, text, uuid
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_public_booking(
  uuid, uuid, uuid[], uuid[], uuid, timestamptz, text, text, text, text, uuid
) TO service_role;

-- ---------------------------------------------------------------------------
-- 2. Customer self-service cancellation RPC (cancellation_window_hours)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_customer_appointment(
  p_tenant_id      uuid,
  p_appointment_id uuid,
  p_reason         text DEFAULT NULL
)
RETURNS TABLE (
  appointment_id uuid,
  status         public.appointment_status
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_caller_id           uuid := auth.uid();
  v_booking             public.appointments%ROWTYPE;
  v_cancel_window_hours integer := 24;
  v_policy_notes        text;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Sign in to manage your appointments.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.tenants t
    WHERE t.id = p_tenant_id AND t.status = 'active'
  ) THEN
    RAISE EXCEPTION 'UNAVAILABLE: This business workspace is currently unavailable.';
  END IF;

  SELECT a.*
  INTO v_booking
  FROM public.appointments a
  JOIN public.customers c
    ON c.tenant_id = a.tenant_id
   AND c.id = a.customer_id
  WHERE a.tenant_id = p_tenant_id
    AND a.id = p_appointment_id
    AND c.profile_id = v_caller_id
  FOR UPDATE OF a;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: We could not find this appointment in your account.';
  END IF;

  IF v_booking.status NOT IN ('pending_approval', 'confirmed') THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_CANCELLABLE: This appointment can no longer be cancelled online.';
  END IF;

  SELECT
    greatest(0, coalesce(ts.cancellation_window_hours, 24)),
    nullif(btrim(ts.cancellation_policy_notes), '')
  INTO v_cancel_window_hours, v_policy_notes
  FROM public.tenant_settings ts
  WHERE ts.tenant_id = p_tenant_id;

  IF v_booking.starts_at <= now() THEN
    RAISE EXCEPTION 'CANCELLATION_WINDOW_EXPIRED: Appointments that have already started cannot be cancelled online.';
  END IF;

  IF v_cancel_window_hours > 0
     AND v_booking.starts_at < now() + pg_catalog.make_interval(hours => v_cancel_window_hours) THEN
    RAISE EXCEPTION 'CANCELLATION_WINDOW_EXPIRED: Cancellations must be made at least % hours before the appointment.%',
      v_cancel_window_hours,
      CASE WHEN v_policy_notes IS NOT NULL THEN ' Policy: ' || v_policy_notes ELSE '' END;
  END IF;

  UPDATE public.appointments
  SET
    status = 'cancelled'::public.appointment_status,
    cancelled_at = now(),
    cancellation_reason = coalesce(nullif(btrim(p_reason), ''), 'Cancelled by customer')
  WHERE tenant_id = p_tenant_id
    AND id = v_booking.id;

  RETURN QUERY
  SELECT v_booking.id, 'cancelled'::public.appointment_status;
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_customer_appointment(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_customer_appointment(uuid, uuid, text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Customer self-service reschedule RPC (reschedule_window_hours + rules)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reschedule_customer_appointment(
  p_tenant_id      uuid,
  p_appointment_id uuid,
  p_starts_at      timestamptz,
  p_expected_start timestamptz
)
RETURNS TABLE (
  appointment_id uuid,
  status         public.appointment_status,
  starts_at      timestamptz,
  ends_at        timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_caller_id               uuid := auth.uid();
  v_booking                 public.appointments%ROWTYPE;
  v_timezone                text;
  v_reschedule_hours        integer := 24;
  v_lead_minutes            integer := 0;
  v_max_advance_days        integer := 60;
  v_default_buffer_minutes  integer := 0;
  v_max_service_buffer      integer := 0;
  v_effective_buffer        integer := 0;
  v_buffer_interval         interval;
  v_policy_notes            text;
  v_shift_by                interval;
  v_new_end                 timestamptz;
  v_today_local             date;
  v_new_local_date          date;
  v_assigned_staff          uuid[];
  v_assigned_resources      uuid[];
  v_lock_id                 uuid;
BEGIN
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Sign in to manage your appointments.';
  END IF;

  SELECT coalesce(nullif(btrim(t.timezone), ''), 'Asia/Manila')
  INTO v_timezone
  FROM public.tenants t
  WHERE t.id = p_tenant_id AND t.status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'UNAVAILABLE: This business workspace is currently unavailable.';
  END IF;

  SELECT a.*
  INTO v_booking
  FROM public.appointments a
  JOIN public.customers c
    ON c.tenant_id = a.tenant_id
   AND c.id = a.customer_id
  WHERE a.tenant_id = p_tenant_id
    AND a.id = p_appointment_id
    AND c.profile_id = v_caller_id
  FOR UPDATE OF a;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: We could not find this appointment in your account.';
  END IF;

  IF v_booking.status NOT IN ('pending_approval', 'confirmed')
     OR v_booking.starts_at IS DISTINCT FROM p_expected_start THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_RESCHEDULABLE: This appointment changed or can no longer be rescheduled.';
  END IF;

  SELECT
    greatest(0, coalesce(ts.reschedule_window_hours, 24)),
    greatest(0, coalesce(ts.booking_lead_time_minutes, 0)),
    greatest(0, coalesce(ts.max_advance_days, 60)),
    greatest(0, coalesce(ts.default_buffer_minutes, 0)),
    nullif(btrim(ts.cancellation_policy_notes), '')
  INTO
    v_reschedule_hours,
    v_lead_minutes,
    v_max_advance_days,
    v_default_buffer_minutes,
    v_policy_notes
  FROM public.tenant_settings ts
  WHERE ts.tenant_id = p_tenant_id;

  IF v_booking.starts_at <= now() THEN
    RAISE EXCEPTION 'RESCHEDULE_WINDOW_EXPIRED: Appointments that have already started cannot be rescheduled online.';
  END IF;

  IF v_reschedule_hours > 0
     AND v_booking.starts_at < now() + pg_catalog.make_interval(hours => v_reschedule_hours) THEN
    RAISE EXCEPTION 'RESCHEDULE_WINDOW_EXPIRED: Rescheduling must be requested at least % hours before the appointment.%',
      v_reschedule_hours,
      CASE WHEN v_policy_notes IS NOT NULL THEN ' Policy: ' || v_policy_notes ELSE '' END;
  END IF;

  IF p_starts_at < now() + pg_catalog.make_interval(mins => v_lead_minutes) THEN
    RAISE EXCEPTION 'LEAD_TIME_VIOLATION: The new time does not meet the minimum advance notice requirement.';
  END IF;

  v_today_local := (now() AT TIME ZONE v_timezone)::date;
  v_new_local_date := (p_starts_at AT TIME ZONE v_timezone)::date;
  IF v_new_local_date < v_today_local OR v_new_local_date > v_today_local + v_max_advance_days THEN
    RAISE EXCEPTION 'OUTSIDE_BOOKING_WINDOW: Choose a new date within the business advance booking window.';
  END IF;

  v_shift_by := p_starts_at - v_booking.starts_at;
  v_new_end := v_booking.ends_at + v_shift_by;

  SELECT coalesce(max(greatest(0, coalesce(s.buffer_minutes, 0))), 0)::integer
  INTO v_max_service_buffer
  FROM public.appointment_services aps
  JOIN public.services s ON s.tenant_id = aps.tenant_id AND s.id = aps.service_id
  WHERE aps.tenant_id = p_tenant_id
    AND aps.appointment_id = v_booking.id;

  v_effective_buffer := greatest(v_max_service_buffer, v_default_buffer_minutes);
  v_buffer_interval := pg_catalog.make_interval(mins => v_effective_buffer);

  IF EXISTS (
    SELECT 1
    FROM public.business_closures bc
    WHERE bc.tenant_id = p_tenant_id
      AND bc.starts_at < v_new_end
      AND bc.ends_at > p_starts_at
  ) THEN
    RAISE EXCEPTION 'OUTSIDE_BOOKING_WINDOW: The business is closed during the selected time.';
  END IF;

  v_assigned_staff := ARRAY(
    SELECT v_booking.staff_id
    UNION
    SELECT aps.staff_id
    FROM public.appointment_services aps
    WHERE aps.tenant_id = p_tenant_id
      AND aps.appointment_id = v_booking.id
      AND aps.staff_id IS NOT NULL
    ORDER BY 1
  );

  v_assigned_resources := ARRAY(
    SELECT DISTINCT ra.resource_id
    FROM public.resource_allocations ra
    WHERE ra.tenant_id = p_tenant_id
      AND ra.appointment_id = v_booking.id
    ORDER BY ra.resource_id
  );

  FOREACH v_lock_id IN ARRAY v_assigned_staff LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(p_tenant_id::text || ':' || v_lock_id::text)
    );
  END LOOP;

  FOREACH v_lock_id IN ARRAY v_assigned_resources LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(p_tenant_id::text || ':resource:' || v_lock_id::text)
    );
  END LOOP;

  IF EXISTS (
    SELECT 1
    FROM public.leaves lv
    WHERE lv.tenant_id = p_tenant_id
      AND lv.staff_id = ANY(v_assigned_staff)
      AND lv.approved = true
      AND lv.starts_on <= ((v_new_end - interval '1 millisecond') AT TIME ZONE v_timezone)::date
      AND lv.ends_on >= v_new_local_date
  ) THEN
    RAISE EXCEPTION 'STAFF_UNAVAILABLE: The assigned staff member is on leave on the chosen date.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.appointments other
    WHERE other.tenant_id = p_tenant_id
      AND other.id <> v_booking.id
      AND other.status IN ('pending_approval', 'confirmed', 'checked_in', 'in_service')
      AND other.starts_at < (v_new_end + v_buffer_interval)
      AND (other.ends_at + v_buffer_interval) > p_starts_at
      AND (
        other.staff_id = ANY(v_assigned_staff)
        OR EXISTS (
          SELECT 1
          FROM public.appointment_services line
          WHERE line.tenant_id = p_tenant_id
            AND line.appointment_id = other.id
            AND line.staff_id = ANY(v_assigned_staff)
        )
      )
  ) OR EXISTS (
    SELECT 1
    FROM public.resource_allocations allocation
    JOIN public.resource_allocations other
      ON other.tenant_id = allocation.tenant_id
     AND other.resource_id = allocation.resource_id
    WHERE allocation.tenant_id = p_tenant_id
      AND allocation.appointment_id = v_booking.id
      AND other.appointment_id IS DISTINCT FROM v_booking.id
      AND other.starts_at < (allocation.ends_at + v_shift_by)
      AND other.ends_at > (allocation.starts_at + v_shift_by)
  ) THEN
    RAISE EXCEPTION 'SLOT_TAKEN: The assigned staff or resource is already booked at that time.';
  END IF;

  UPDATE public.appointments
  SET starts_at = p_starts_at,
      ends_at = v_new_end
  WHERE tenant_id = p_tenant_id
    AND id = v_booking.id;

  UPDATE public.resource_allocations
  SET starts_at = starts_at + v_shift_by,
      ends_at = ends_at + v_shift_by
  WHERE tenant_id = p_tenant_id
    AND appointment_id = v_booking.id;

  RETURN QUERY
  SELECT v_booking.id, v_booking.status, p_starts_at, v_new_end;
END;
$$;

REVOKE ALL ON FUNCTION public.reschedule_customer_appointment(uuid, uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reschedule_customer_appointment(uuid, uuid, timestamptz, timestamptz) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Upgrade merchant operator reschedule_appointment with buffered conflict check
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reschedule_appointment(
  p_tenant_id      uuid,
  p_appointment_id uuid,
  p_date           date,
  p_time           time,
  p_expected_start timestamptz
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  booking                  public.appointments%ROWTYPE;
  workspace_timezone       text;
  default_buffer_mins      integer := 0;
  service_buffer_mins      integer := 0;
  effective_buffer_mins    integer := 0;
  buffer_interval          interval;
  new_start                timestamptz;
  new_end                  timestamptz;
  shift_by                 interval;
  assigned_staff           uuid[];
  assigned_resources       uuid[];
  lock_id                  uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.tenant_memberships
    WHERE tenant_id = p_tenant_id AND profile_id = auth.uid()
      AND role IN ('owner', 'admin', 'receptionist')
  ) AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'You do not have permission to reschedule appointments.';
  END IF;

  SELECT coalesce(nullif(btrim(timezone), ''), 'Asia/Manila')
  INTO workspace_timezone
  FROM public.tenants
  WHERE id = p_tenant_id AND status = 'active';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This workspace is unavailable.';
  END IF;

  SELECT *
  INTO booking
  FROM public.appointments
  WHERE tenant_id = p_tenant_id AND id = p_appointment_id
  FOR UPDATE;
  IF NOT FOUND OR booking.status NOT IN ('pending_approval', 'confirmed')
     OR booking.starts_at IS DISTINCT FROM p_expected_start THEN
    RAISE EXCEPTION 'This appointment changed or can no longer be rescheduled. Reopen its details and try again.';
  END IF;

  new_start := (p_date + p_time) AT TIME ZONE workspace_timezone;
  IF new_start <= now() THEN
    RAISE EXCEPTION 'Choose a future appointment time.';
  END IF;
  shift_by := new_start - booking.starts_at;
  new_end := booking.ends_at + shift_by;

  SELECT greatest(0, coalesce(ts.default_buffer_minutes, 0))
  INTO default_buffer_mins
  FROM public.tenant_settings ts
  WHERE ts.tenant_id = p_tenant_id;

  SELECT coalesce(max(greatest(0, coalesce(s.buffer_minutes, 0))), 0)::integer
  INTO service_buffer_mins
  FROM public.appointment_services aps
  JOIN public.services s ON s.tenant_id = aps.tenant_id AND s.id = aps.service_id
  WHERE aps.tenant_id = p_tenant_id AND aps.appointment_id = booking.id;

  effective_buffer_mins := greatest(service_buffer_mins, coalesce(default_buffer_mins, 0));
  buffer_interval := pg_catalog.make_interval(mins => effective_buffer_mins);

  assigned_staff := ARRAY(
    SELECT booking.staff_id
    UNION
    SELECT staff_id FROM public.appointment_services
      WHERE tenant_id = p_tenant_id AND appointment_id = booking.id AND staff_id IS NOT NULL
    ORDER BY 1
  );
  assigned_resources := ARRAY(
    SELECT DISTINCT resource_id FROM public.resource_allocations
      WHERE tenant_id = p_tenant_id AND appointment_id = booking.id
    ORDER BY resource_id
  );
  FOREACH lock_id IN ARRAY assigned_staff LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_tenant_id::text || ':' || lock_id::text));
  END LOOP;
  FOREACH lock_id IN ARRAY assigned_resources LOOP
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(p_tenant_id::text || ':resource:' || lock_id::text));
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM public.appointments AS other
    WHERE other.tenant_id = p_tenant_id AND other.id <> booking.id
      AND other.status IN ('pending_approval', 'confirmed', 'checked_in', 'in_service')
      AND other.starts_at < (new_end + buffer_interval)
      AND (other.ends_at + buffer_interval) > new_start
      AND (other.staff_id = ANY(assigned_staff) OR EXISTS (
        SELECT 1 FROM public.appointment_services AS line
        WHERE line.tenant_id = p_tenant_id AND line.appointment_id = other.id AND line.staff_id = ANY(assigned_staff)
      ))
  ) OR EXISTS (
    SELECT 1 FROM public.resource_allocations AS allocation
    JOIN public.resource_allocations AS other ON other.tenant_id = allocation.tenant_id AND other.resource_id = allocation.resource_id
    WHERE allocation.tenant_id = p_tenant_id AND allocation.appointment_id = booking.id
      AND other.appointment_id IS DISTINCT FROM booking.id
      AND other.starts_at < allocation.ends_at + shift_by AND other.ends_at > allocation.starts_at + shift_by
  ) THEN
    RAISE EXCEPTION 'The assigned staff or resource is already booked (including cleanup buffer) at that time.';
  END IF;

  UPDATE public.appointments
  SET starts_at = new_start, ends_at = new_end
  WHERE tenant_id = p_tenant_id AND id = booking.id;

  UPDATE public.resource_allocations
  SET starts_at = starts_at + shift_by, ends_at = ends_at + shift_by
  WHERE tenant_id = p_tenant_id AND appointment_id = booking.id;
END;
$$;

REVOKE ALL ON FUNCTION public.reschedule_appointment(uuid, uuid, date, time, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reschedule_appointment(uuid, uuid, date, time, timestamptz) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Upgrade walk-in & waitlist conversion RPCs to honor default_buffer_minutes & timezone
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_walkin_appointment_safe(
  p_tenant_id        uuid,
  p_customer_id      uuid,
  p_staff_id         uuid,
  p_service_id       uuid,
  p_starts_at        timestamptz,
  p_ends_at          timestamptz,
  p_total_cents      integer DEFAULT 0,
  p_duration_minutes integer DEFAULT 60,
  p_notes            text DEFAULT NULL,
  p_timezone         text DEFAULT 'Asia/Manila'
)
RETURNS TABLE(appointment_id uuid, starts_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_caller_id           uuid := auth.uid();
  v_created_by          uuid;
  v_appointment_id      uuid;
  v_workspace_timezone  text;
  v_default_buffer_mins integer := 0;
  v_service_buffer_mins integer := 0;
  v_effective_buffer    integer := 0;
  v_buffer_interval     interval;
BEGIN
  IF p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'INVALID_TIME_RANGE: ends_at must be after starts_at';
  END IF;

  PERFORM public.assert_tenant_operator(p_tenant_id);

  SELECT coalesce(nullif(btrim(t.timezone), ''), 'Asia/Manila')
  INTO v_workspace_timezone
  FROM public.tenants t
  WHERE t.id = p_tenant_id;

  SELECT greatest(0, coalesce(ts.default_buffer_minutes, 0))
  INTO v_default_buffer_mins
  FROM public.tenant_settings ts
  WHERE ts.tenant_id = p_tenant_id;

  IF p_service_id IS NOT NULL THEN
    SELECT greatest(0, coalesce(s.buffer_minutes, 0))
    INTO v_service_buffer_mins
    FROM public.services s
    WHERE s.tenant_id = p_tenant_id AND s.id = p_service_id;
  END IF;

  v_effective_buffer := greatest(coalesce(v_service_buffer_mins, 0), coalesce(v_default_buffer_mins, 0));
  v_buffer_interval := pg_catalog.make_interval(mins => v_effective_buffer);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_tenant_id::text || ':' || p_staff_id::text)
  );

  IF EXISTS (
    SELECT 1
    FROM public.appointments a
    WHERE a.tenant_id = p_tenant_id
      AND a.status IN ('pending_approval', 'confirmed', 'checked_in', 'in_service')
      AND a.starts_at < (p_ends_at + v_buffer_interval)
      AND (a.ends_at + v_buffer_interval) > p_starts_at
      AND (
        a.staff_id = p_staff_id
        OR EXISTS (
          SELECT 1
          FROM public.appointment_services aps
          WHERE aps.tenant_id = p_tenant_id
            AND aps.appointment_id = a.id
            AND aps.staff_id = p_staff_id
        )
      )
  ) THEN
    RAISE EXCEPTION 'SLOT_UNAVAILABLE: staff member already has an overlapping booking';
  END IF;

  SELECT pr.id INTO v_created_by
  FROM public.profiles pr
  WHERE pr.id = v_caller_id
  LIMIT 1;

  INSERT INTO public.appointments (
    tenant_id,
    customer_id,
    staff_id,
    starts_at,
    ends_at,
    status,
    source,
    total_cents,
    notes,
    timezone,
    created_by
  )
  VALUES (
    p_tenant_id,
    p_customer_id,
    p_staff_id,
    p_starts_at,
    p_ends_at,
    'confirmed'::public.appointment_status,
    'walk_in'::public.booking_source,
    coalesce(p_total_cents, 0),
    p_notes,
    coalesce(nullif(btrim(p_timezone), ''), v_workspace_timezone, 'Asia/Manila'),
    v_created_by
  )
  RETURNING id INTO v_appointment_id;

  IF p_service_id IS NOT NULL THEN
    INSERT INTO public.appointment_services (
      tenant_id,
      appointment_id,
      service_id,
      staff_id,
      duration_minutes,
      price_cents
    )
    VALUES (
      p_tenant_id,
      v_appointment_id,
      p_service_id,
      p_staff_id,
      greatest(coalesce(p_duration_minutes, 60), 15),
      coalesce(p_total_cents, 0)
    );
  END IF;

  RETURN QUERY
  SELECT v_appointment_id AS appointment_id, p_starts_at AS starts_at;
END;
$$;

CREATE OR REPLACE FUNCTION public.convert_waitlist_entry_to_appointment(
  p_tenant_id         uuid,
  p_waitlist_entry_id uuid,
  p_staff_id          uuid,
  p_starts_at         timestamptz,
  p_ends_at           timestamptz,
  p_notes             text DEFAULT NULL,
  p_mark_notified     boolean DEFAULT true,
  p_timezone          text DEFAULT 'Asia/Manila'
)
RETURNS TABLE(appointment_id uuid, waitlist_entry_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_caller_id           uuid := auth.uid();
  v_created_by          uuid;
  v_entry               public.waitlist_entries%ROWTYPE;
  v_price_cents         integer := 0;
  v_duration_minutes    integer;
  v_appointment_id      uuid;
  v_workspace_timezone  text;
  v_default_buffer_mins integer := 0;
  v_service_buffer_mins integer := 0;
  v_effective_buffer    integer := 0;
  v_buffer_interval     interval;
BEGIN
  IF p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'INVALID_TIME_RANGE: ends_at must be after starts_at';
  END IF;

  PERFORM public.assert_tenant_operator(p_tenant_id);

  SELECT coalesce(nullif(btrim(t.timezone), ''), 'Asia/Manila')
  INTO v_workspace_timezone
  FROM public.tenants t
  WHERE t.id = p_tenant_id;

  SELECT greatest(0, coalesce(ts.default_buffer_minutes, 0))
  INTO v_default_buffer_mins
  FROM public.tenant_settings ts
  WHERE ts.tenant_id = p_tenant_id;

  SELECT * INTO v_entry
  FROM public.waitlist_entries w
  WHERE w.id = p_waitlist_entry_id
    AND w.tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_entry.status NOT IN ('waiting', 'notified')
     OR v_entry.converted_appointment_id IS NOT NULL THEN
    RAISE EXCEPTION 'WAITLIST_NOT_CONVERTIBLE: waiting list entry is not active';
  END IF;

  v_duration_minutes := greatest(
    15,
    floor(extract(epoch FROM (p_ends_at - p_starts_at)) / 60)::integer
  );

  IF v_entry.service_id IS NOT NULL THEN
    SELECT
      coalesce(s.price_cents, 0),
      coalesce(s.duration_minutes, v_duration_minutes),
      greatest(0, coalesce(s.buffer_minutes, 0))
    INTO v_price_cents, v_duration_minutes, v_service_buffer_mins
    FROM public.services s
    WHERE s.tenant_id = p_tenant_id
      AND s.id = v_entry.service_id
    LIMIT 1;
  END IF;

  v_effective_buffer := greatest(coalesce(v_service_buffer_mins, 0), coalesce(v_default_buffer_mins, 0));
  v_buffer_interval := pg_catalog.make_interval(mins => v_effective_buffer);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_tenant_id::text || ':' || p_staff_id::text)
  );

  IF EXISTS (
    SELECT 1
    FROM public.appointments a
    WHERE a.tenant_id = p_tenant_id
      AND a.status IN ('pending_approval', 'confirmed', 'checked_in', 'in_service')
      AND a.starts_at < (p_ends_at + v_buffer_interval)
      AND (a.ends_at + v_buffer_interval) > p_starts_at
      AND (
        a.staff_id = p_staff_id
        OR EXISTS (
          SELECT 1
          FROM public.appointment_services aps
          WHERE aps.tenant_id = p_tenant_id
            AND aps.appointment_id = a.id
            AND aps.staff_id = p_staff_id
        )
      )
  ) THEN
    RAISE EXCEPTION 'SLOT_UNAVAILABLE: staff member already has an overlapping booking';
  END IF;

  SELECT pr.id INTO v_created_by
  FROM public.profiles pr
  WHERE pr.id = v_caller_id
  LIMIT 1;

  INSERT INTO public.appointments (
    tenant_id,
    customer_id,
    staff_id,
    starts_at,
    ends_at,
    status,
    source,
    total_cents,
    notes,
    timezone,
    waitlist_entry_id,
    created_by
  )
  VALUES (
    p_tenant_id,
    v_entry.customer_id,
    p_staff_id,
    p_starts_at,
    p_ends_at,
    'confirmed'::public.appointment_status,
    'walk_in'::public.booking_source,
    coalesce(v_price_cents, 0),
    coalesce(p_notes, v_entry.notes),
    coalesce(nullif(btrim(p_timezone), ''), v_workspace_timezone, 'Asia/Manila'),
    v_entry.id,
    v_created_by
  )
  RETURNING id INTO v_appointment_id;

  IF v_entry.service_id IS NOT NULL THEN
    INSERT INTO public.appointment_services (
      tenant_id,
      appointment_id,
      service_id,
      staff_id,
      duration_minutes,
      price_cents
    )
    VALUES (
      p_tenant_id,
      v_appointment_id,
      v_entry.service_id,
      p_staff_id,
      greatest(coalesce(v_duration_minutes, 60), 15),
      coalesce(v_price_cents, 0)
    );
  END IF;

  UPDATE public.waitlist_entries
  SET
    status                   = 'converted'::public.waitlist_status,
    staff_id                 = p_staff_id,
    converted_appointment_id = v_appointment_id,
    notified_at              = CASE
                                 WHEN p_mark_notified THEN coalesce(notified_at, now())
                                 ELSE notified_at
                               END,
    notes                    = coalesce(p_notes, notes),
    updated_at               = now()
  WHERE id = v_entry.id
    AND tenant_id = p_tenant_id;

  RETURN QUERY
  SELECT v_appointment_id AS appointment_id, v_entry.id AS waitlist_entry_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_walkin_appointment_safe(
  uuid, uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, text, text
) FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.convert_waitlist_entry_to_appointment(
  uuid, uuid, uuid, timestamptz, timestamptz, text, boolean, text
) FROM PUBLIC, anon;

-- Allow signed-in customers to read their own appointments (writes remain gated by RPCs)
DROP POLICY IF EXISTS appointments_customer_read_own ON public.appointments;
CREATE POLICY appointments_customer_read_own
ON public.appointments
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.customers c
    WHERE c.tenant_id = appointments.tenant_id
      AND c.id = appointments.customer_id
      AND c.profile_id = auth.uid()
  )
);

DROP POLICY IF EXISTS appointment_services_customer_read_own ON public.appointment_services;
CREATE POLICY appointment_services_customer_read_own
ON public.appointment_services
FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.appointments a
    JOIN public.customers c
      ON c.tenant_id = a.tenant_id
     AND c.id = a.customer_id
    WHERE a.tenant_id = appointment_services.tenant_id
      AND a.id = appointment_services.appointment_id
      AND c.profile_id = auth.uid()
  )
);

NOTIFY pgrst, 'reload schema';

COMMIT;
