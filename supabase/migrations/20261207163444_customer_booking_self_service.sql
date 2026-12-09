-- ============================================================
-- Fides: customers cancel and move their own bookings, from the portal
-- or from the private link in their email
-- ============================================================

begin;

CREATE OR REPLACE FUNCTION public.cancel_booking_for_customer(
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
  v_booking             public.appointments%ROWTYPE;
  v_cancel_window_hours integer := 24;
  v_policy_notes        text;
BEGIN
  -- tells the notification trigger the customer did this
  PERFORM pg_catalog.set_config('fides.by_customer', 'on', true);

  IF NOT EXISTS (
    SELECT 1 FROM public.tenants t
    WHERE t.id = p_tenant_id AND t.status = 'active'
  ) THEN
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

  IF v_booking.status NOT IN ('pending_approval', 'confirmed') THEN
    RAISE EXCEPTION 'APPOINTMENT_NOT_CANCELLABLE: This appointment can no longer be cancelled online.';
  END IF;

  SELECT
    greatest(0, coalesce(ts.cancellation_window_hours, 24)),
    nullif(btrim(ts.cancellation_policy_notes), '')
  INTO v_cancel_window_hours, v_policy_notes
  FROM public.tenant_settings ts
  WHERE ts.tenant_id = p_tenant_id;

  -- a business without a settings row keeps the defaults instead of having no limit
  v_cancel_window_hours := coalesce(v_cancel_window_hours, 24);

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
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.appointments a
    JOIN public.customers c ON c.tenant_id = a.tenant_id AND c.id = a.customer_id
    WHERE a.tenant_id = p_tenant_id AND a.id = p_appointment_id AND c.profile_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND: We could not find this appointment in your account.';
  END IF;
  RETURN QUERY SELECT * FROM public.cancel_booking_for_customer(p_tenant_id, p_appointment_id, p_reason);
END;
$$;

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
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.appointments a
    JOIN public.customers c ON c.tenant_id = a.tenant_id AND c.id = a.customer_id
    WHERE a.tenant_id = p_tenant_id AND a.id = p_appointment_id AND c.profile_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'NOT_FOUND: We could not find this appointment in your account.';
  END IF;
  RETURN QUERY SELECT * FROM public.reschedule_booking_for_customer(p_tenant_id, p_appointment_id, p_starts_at, p_expected_start);
END;
$$;

revoke all on function public.cancel_booking_for_customer(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.reschedule_booking_for_customer(uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.cancel_booking_for_customer(uuid, uuid, text) to service_role;
grant execute on function public.reschedule_booking_for_customer(uuid, uuid, timestamptz, timestamptz) to service_role;

-- the desk hears about it even when the customer has no account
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
  v_by_customer := coalesce(auth.uid() = v_customer, false)
    or coalesce(current_setting('fides.by_customer', true), '') = 'on';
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

-- ---------------------------------------------------------------------------
-- one secret per booking, carried by the "manage booking" link in its email
-- ---------------------------------------------------------------------------
create table if not exists public.appointment_manage_links (
  token uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.appointment_manage_links enable row level security;
revoke all on public.appointment_manage_links from public, anon, authenticated;
grant select, insert, update, delete on public.appointment_manage_links to service_role;

create or replace function public.appointment_manage_link(p_appointment_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  insert into public.appointment_manage_links as l (appointment_id)
  values (p_appointment_id)
  on conflict (appointment_id) do update set appointment_id = l.appointment_id
  returning l.token
$$;

revoke all on function public.appointment_manage_link(uuid) from public, anon, authenticated;
grant execute on function public.appointment_manage_link(uuid) to service_role;

notify pgrst, 'reload schema';

commit;
