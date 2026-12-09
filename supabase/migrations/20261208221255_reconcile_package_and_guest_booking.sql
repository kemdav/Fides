-- ============================================================
-- Fides: make the guest-email and package migrations agree
-- ============================================================
-- The packages migration (20261205151500) and the guest booking email migration
-- (20261207152453) each rewrote create_public_booking. Applied in order, the second
-- one adds a stale overload without p_package_ids, and the app calls the package
-- version, so the "match a returning guest by email only" fix never ran. The booking
-- self-service migration (20261207163444) also rebuilt the reschedule function with
-- the join that ignores package lines, so a package booking lost its buffer time.
-- This migration keeps both changes.

begin;

-- the stale overload from the guest email migration
DROP FUNCTION IF EXISTS public.create_public_booking(
  uuid, uuid, uuid[], uuid[], uuid, timestamptz, text, text, text, text, uuid
);

-- the package version, matching a returning guest by email only
CREATE OR REPLACE FUNCTION public.create_public_booking(
  p_tenant_id           uuid,
  p_service_id          uuid DEFAULT NULL,
  p_extra_service_ids   uuid[] DEFAULT '{}'::uuid[],
  p_package_ids         uuid[] DEFAULT '{}'::uuid[],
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
  v_package_ids              uuid[];
  v_addon_ids                uuid[];
  v_effective_service_ids    uuid[];
  v_service_count            integer := 0;
  v_package_count            integer := 0;
  v_addon_count              integer := 0;
  v_total_duration_minutes   integer := 0;
  v_total_cents              integer := 0;
  v_max_service_buffer       integer := 0;
  v_pkg_duration_minutes     integer := 0;
  v_pkg_cents                integer := 0;
  v_pkg_buffer               integer := 0;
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

  -- Deduplicate requested standalone services and packages
  SELECT coalesce(array_agg(DISTINCT s_id), '{}'::uuid[])
  INTO v_service_ids
  FROM unnest(ARRAY[p_service_id] || coalesce(p_extra_service_ids, '{}'::uuid[])) AS s_id
  WHERE s_id IS NOT NULL;

  SELECT coalesce(array_agg(DISTINCT pkg_id), '{}'::uuid[])
  INTO v_package_ids
  FROM unnest(coalesce(p_package_ids, '{}'::uuid[])) AS pkg_id
  WHERE pkg_id IS NOT NULL;

  IF coalesce(cardinality(v_service_ids), 0) = 0
     AND coalesce(cardinality(v_package_ids), 0) = 0 THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Choose a valid service or package.';
  END IF;

  IF coalesce(cardinality(v_service_ids), 0) > 0 THEN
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
  END IF;

  IF coalesce(cardinality(v_package_ids), 0) > 0 THEN
    SELECT
      count(*)::integer,
      coalesce(sum(pkg_resolved.resolved_duration), 0)::integer,
      coalesce(sum(greatest(0, pkg_resolved.price_cents)), 0)::integer,
      coalesce(max(pkg_resolved.max_buffer), 0)::integer
    INTO
      v_package_count,
      v_pkg_duration_minutes,
      v_pkg_cents,
      v_pkg_buffer
    FROM (
      SELECT
        p.id,
        p.price_cents,
        CASE
          WHEN coalesce(p.duration_minutes, 0) > 0 THEN p.duration_minutes
          ELSE coalesce(sum(greatest(1, bs.duration_minutes) * greatest(1, pi.quantity)), 0)::integer
        END AS resolved_duration,
        coalesce(max(greatest(0, coalesce(bs.buffer_minutes, 0))), 0)::integer AS max_buffer
      FROM public.packages p
      JOIN public.package_items pi
        ON pi.tenant_id = p.tenant_id
       AND pi.package_id = p.id
      JOIN public.services bs
        ON bs.tenant_id = pi.tenant_id
       AND bs.id = pi.service_id
       AND bs.active = true
       AND bs.is_archived = false
      WHERE p.tenant_id = p_tenant_id
        AND p.id = ANY(v_package_ids)
        AND p.active = true
        AND p.is_archived = false
      GROUP BY p.id, p.price_cents, p.duration_minutes
    ) pkg_resolved;

    IF v_package_count <> cardinality(v_package_ids) THEN
      RAISE EXCEPTION 'SERVICE_UNAVAILABLE: One or more selected packages are no longer available.';
    END IF;

    v_total_duration_minutes := v_total_duration_minutes + v_pkg_duration_minutes;
    v_total_cents := v_total_cents + v_pkg_cents;
    v_max_service_buffer := greatest(v_max_service_buffer, v_pkg_buffer);
  END IF;

  -- Effective services = standalone services + active services inside selected packages
  SELECT coalesce(array_agg(DISTINCT eff_id), '{}'::uuid[])
  INTO v_effective_service_ids
  FROM (
    SELECT unnest(v_service_ids) AS eff_id
    UNION ALL
    SELECT pi.service_id AS eff_id
    FROM public.package_items pi
    JOIN public.services bs
      ON bs.tenant_id = pi.tenant_id
     AND bs.id = pi.service_id
     AND bs.active = true
     AND bs.is_archived = false
    WHERE pi.tenant_id = p_tenant_id
      AND pi.package_id = ANY(v_package_ids)
  ) all_svcs
  WHERE eff_id IS NOT NULL;

  -- Validate optional add-ons against effective service IDs and include snapshot totals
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
            AND sal.service_id = ANY(v_effective_service_ids)
        )
      );

    IF v_addon_count <> cardinality(v_addon_ids) THEN
      RAISE EXCEPTION 'SERVICE_UNAVAILABLE: One or more selected add-ons are no longer available for this service.';
    END IF;
  END IF;

  IF v_total_duration_minutes <= 0 THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Selected service or package has no bookable duration.';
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

  -- Determine active eligible staff meeting skill requirements for all selected & bundled services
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
      FROM unnest(v_effective_service_ids) AS req_svc_id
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

    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtext(p_tenant_id::text || ':' || v_candidate_staff.id::text)
    );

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

  -- Persist normalized service, package, and add-on line items (no double-counting)
  IF coalesce(cardinality(v_service_ids), 0) > 0 THEN
    INSERT INTO public.appointment_services (
      tenant_id,
      appointment_id,
      line_type,
      service_id,
      item_name,
      staff_id,
      price_cents,
      duration_minutes
    )
    SELECT
      p_tenant_id,
      v_appointment_id,
      'service',
      s.id,
      s.name,
      v_assigned_staff_id,
      greatest(0, s.price_cents),
      greatest(1, s.duration_minutes)
    FROM public.services s
    WHERE s.tenant_id = p_tenant_id
      AND s.id = ANY(v_service_ids);
  END IF;

  IF coalesce(cardinality(v_package_ids), 0) > 0 THEN
    INSERT INTO public.appointment_services (
      tenant_id,
      appointment_id,
      line_type,
      package_id,
      item_name,
      staff_id,
      price_cents,
      duration_minutes
    )
    SELECT
      p_tenant_id,
      v_appointment_id,
      'package',
      p.id,
      p.name,
      v_assigned_staff_id,
      greatest(0, p.price_cents),
      CASE
        WHEN coalesce(p.duration_minutes, 0) > 0 THEN p.duration_minutes
        ELSE coalesce(
          (
            SELECT sum(greatest(1, bs.duration_minutes) * greatest(1, pi.quantity))::integer
            FROM public.package_items pi
            JOIN public.services bs
              ON bs.tenant_id = pi.tenant_id
             AND bs.id = pi.service_id
             AND bs.active = true
             AND bs.is_archived = false
            WHERE pi.tenant_id = p_tenant_id
              AND pi.package_id = p.id
          ),
          0
        )
      END
    FROM public.packages p
    WHERE p.tenant_id = p_tenant_id
      AND p.id = ANY(v_package_ids);
  END IF;

  IF coalesce(cardinality(v_addon_ids), 0) > 0 THEN
    INSERT INTO public.appointment_services (
      tenant_id,
      appointment_id,
      line_type,
      addon_id,
      item_name,
      staff_id,
      price_cents,
      duration_minutes
    )
    SELECT
      p_tenant_id,
      v_appointment_id,
      'addon',
      a.id,
      a.name,
      v_assigned_staff_id,
      greatest(0, a.price_cents),
      greatest(0, a.duration_minutes)
    FROM public.service_addons a
    WHERE a.tenant_id = p_tenant_id
      AND a.id = ANY(v_addon_ids);
  END IF;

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
  uuid, uuid, uuid[], uuid[], uuid[], uuid, timestamptz, text, text, text, text, uuid
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_public_booking(
  uuid, uuid, uuid[], uuid[], uuid[], uuid, timestamptz, text, text, text, text, uuid
) TO service_role;

-- the link-based reschedule, counting the services inside a package for the buffer
CREATE OR REPLACE FUNCTION public.reschedule_booking_for_customer(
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
  -- tells the notification trigger the customer did this
  PERFORM pg_catalog.set_config('fides.by_customer', 'on', true);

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
  WHERE a.tenant_id = p_tenant_id
    AND a.id = p_appointment_id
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

  v_reschedule_hours := coalesce(v_reschedule_hours, 24);
  v_lead_minutes := coalesce(v_lead_minutes, 0);
  v_max_advance_days := coalesce(v_max_advance_days, 60);
  v_default_buffer_minutes := coalesce(v_default_buffer_minutes, 0);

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
  LEFT JOIN public.package_items pi
    ON pi.tenant_id = aps.tenant_id AND pi.package_id = aps.package_id
  JOIN public.services s
    ON s.tenant_id = aps.tenant_id
   AND s.id = coalesce(aps.service_id, pi.service_id)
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

revoke all on function public.reschedule_booking_for_customer(uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.reschedule_booking_for_customer(uuid, uuid, timestamptz, timestamptz) to service_role;

commit;
