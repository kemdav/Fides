-- ============================================================================
-- Fides — Packages & Add-ons Scheduling, Line Items, and Reporting Support
-- Migration: 20261205151500_appointment_packages_addons.sql
-- Purpose:
--   1. Extend public.appointment_services to persist service, package, and
--      add-on line items with item_name snapshots and zero-duration add-ons.
--   2. Update public.appointment_list and public.report_ledger views to read
--      services, packages, and add-ons cleanly without dropping non-service rows.
--   3. Upgrade create_public_booking, create_walkin_appointment_safe,
--      reschedule_customer_appointment, and reschedule_appointment to resolve
--      package + service + add-on durations, buffers, prices, and line items.
-- ============================================================================

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Extend public.appointment_services for service / package / addon lines
-- ---------------------------------------------------------------------------
ALTER TABLE public.appointment_services
  ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS line_type TEXT NOT NULL DEFAULT 'service',
  ADD COLUMN IF NOT EXISTS package_id UUID,
  ADD COLUMN IF NOT EXISTS addon_id UUID,
  ADD COLUMN IF NOT EXISTS item_name TEXT;

UPDATE public.appointment_services
SET id = gen_random_uuid()
WHERE id IS NULL;

ALTER TABLE public.appointment_services
  ALTER COLUMN id SET NOT NULL;

-- Replace legacy (appointment_id, service_id) primary key with surrogate id PK
DO $$
DECLARE
  v_pk_name NAME;
  v_pk_cols TEXT[];
BEGIN
  SELECT
    con.conname,
    array_agg(att.attname::TEXT ORDER BY ord.pos)
  INTO v_pk_name, v_pk_cols
  FROM pg_constraint con
  JOIN LATERAL unnest(con.conkey) WITH ORDINALITY AS ord(attnum, pos) ON TRUE
  JOIN pg_attribute att
    ON att.attrelid = con.conrelid
   AND att.attnum = ord.attnum
  WHERE con.conrelid = 'public.appointment_services'::regclass
    AND con.contype = 'p'
  GROUP BY con.conname;

  IF v_pk_cols IS DISTINCT FROM ARRAY['id']::TEXT[] THEN
    IF v_pk_name IS NOT NULL THEN
      EXECUTE format(
        'ALTER TABLE public.appointment_services DROP CONSTRAINT %I',
        v_pk_name
      );
    END IF;
    ALTER TABLE public.appointment_services
      ADD CONSTRAINT appointment_services_pkey PRIMARY KEY (id);
  END IF;
END;
$$;

-- Only drop NOT NULL on service_id after it is no longer part of the primary key
ALTER TABLE public.appointment_services
  ALTER COLUMN service_id DROP NOT NULL;

-- Allow duration_minutes = 0 for non-duration add-ons while keeping >= 0
ALTER TABLE public.appointment_services
  DROP CONSTRAINT IF EXISTS appointment_services_duration_minutes_check;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.appointment_services'::regclass
      AND conname = 'appointment_services_duration_minutes_check'
  ) THEN
    ALTER TABLE public.appointment_services
      ADD CONSTRAINT appointment_services_duration_minutes_check
      CHECK (duration_minutes >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.appointment_services'::regclass
      AND conname = 'appointment_services_line_type_check'
  ) THEN
    ALTER TABLE public.appointment_services
      ADD CONSTRAINT appointment_services_line_type_check
      CHECK (line_type IN ('service', 'package', 'addon'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.appointment_services'::regclass
      AND conname = 'appointment_services_line_ref_check'
  ) THEN
    ALTER TABLE public.appointment_services
      ADD CONSTRAINT appointment_services_line_ref_check
      CHECK (
        (line_type = 'service' AND service_id IS NOT NULL AND package_id IS NULL AND addon_id IS NULL)
        OR (line_type = 'package' AND package_id IS NOT NULL AND service_id IS NULL AND addon_id IS NULL)
        OR (line_type = 'addon' AND addon_id IS NOT NULL AND service_id IS NULL AND package_id IS NULL)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.appointment_services'::regclass
      AND conname = 'appointment_services_package_fkey'
  ) THEN
    ALTER TABLE public.appointment_services
      ADD CONSTRAINT appointment_services_package_fkey
      FOREIGN KEY (tenant_id, package_id)
      REFERENCES public.packages(tenant_id, id)
      ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.appointment_services'::regclass
      AND conname = 'appointment_services_addon_fkey'
  ) THEN
    ALTER TABLE public.appointment_services
      ADD CONSTRAINT appointment_services_addon_fkey
      FOREIGN KEY (tenant_id, addon_id)
      REFERENCES public.service_addons(tenant_id, id)
      ON DELETE RESTRICT;
  END IF;
END;
$$;

-- Prevent duplicate line items of the same catalog entry on one appointment.
-- Keep these non-partial so NULL package_id/addon_id/service_id values remain distinct
-- while ON CONFLICT (appointment_id, service_id) in seed/SQL infers the unique index.
CREATE UNIQUE INDEX IF NOT EXISTS appointment_services_appt_service_uniq
  ON public.appointment_services (appointment_id, service_id);

CREATE UNIQUE INDEX IF NOT EXISTS appointment_services_appt_package_uniq
  ON public.appointment_services (appointment_id, package_id);

CREATE UNIQUE INDEX IF NOT EXISTS appointment_services_appt_addon_uniq
  ON public.appointment_services (appointment_id, addon_id);

CREATE INDEX IF NOT EXISTS appointment_services_tenant_package_idx
  ON public.appointment_services (tenant_id, package_id)
  WHERE package_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS appointment_services_tenant_addon_idx
  ON public.appointment_services (tenant_id, addon_id)
  WHERE addon_id IS NOT NULL;

-- Backfill snapshot item_name for existing legacy service lines
UPDATE public.appointment_services aps
SET item_name = s.name
FROM public.services s
WHERE aps.item_name IS NULL
  AND aps.service_id IS NOT NULL
  AND s.tenant_id = aps.tenant_id
  AND s.id = aps.service_id;

-- ---------------------------------------------------------------------------
-- 2. Update merchant list & reporting views to include package & addon lines
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.appointment_list
WITH (security_invoker = true) AS
SELECT
  a.id,
  a.tenant_id,
  a.starts_at,
  a.status::text AS status,
  a.source::text AS source,
  a.staff_id,
  nullif(btrim(c.full_name), '') AS customer_name,
  -- walk-ins without a customer record carry the name in the notes. staff are not shown it
  nullif(btrim(substring(a.notes FROM '(?i)customer:\s*([^\n;]+)')), '') AS noted_name,
  m.full_name AS staff_name,
  s.first_service,
  s.service_names,
  coalesce(s.staff_ids, '{}'::uuid[]) AS assigned_staff_ids,
  a.branch_id
FROM public.appointments a
LEFT JOIN public.customers c
  ON c.tenant_id = a.tenant_id AND c.id = a.customer_id
LEFT JOIN public.staff_members m
  ON m.tenant_id = a.tenant_id AND m.id = a.staff_id
LEFT JOIN LATERAL (
  SELECT
    (
      array_agg(
        resolved.line_name
        ORDER BY resolved.type_rank, resolved.line_name
      ) FILTER (WHERE resolved.line_name IS NOT NULL)
    )[1] AS first_service,
    string_agg(
      resolved.line_name,
      ', '
      ORDER BY resolved.type_rank, resolved.line_name
    ) FILTER (WHERE resolved.line_name IS NOT NULL) AS service_names,
    array_agg(resolved.staff_id) FILTER (WHERE resolved.staff_id IS NOT NULL) AS staff_ids
  FROM (
    SELECT
      aps.staff_id,
      CASE aps.line_type
        WHEN 'package' THEN 0
        WHEN 'service' THEN 1
        ELSE 2
      END AS type_rank,
      coalesce(nullif(btrim(aps.item_name), ''), sv.name, pk.name, ad.name) AS line_name
    FROM public.appointment_services aps
    LEFT JOIN public.services sv
      ON sv.tenant_id = aps.tenant_id AND sv.id = aps.service_id
    LEFT JOIN public.packages pk
      ON pk.tenant_id = aps.tenant_id AND pk.id = aps.package_id
    LEFT JOIN public.service_addons ad
      ON ad.tenant_id = aps.tenant_id AND ad.id = aps.addon_id
    WHERE aps.tenant_id = a.tenant_id
      AND aps.appointment_id = a.id
  ) resolved
) s ON TRUE;

CREATE OR REPLACE VIEW public.report_ledger
WITH (security_invoker = true) AS
SELECT
  'sales'::text AS book,
  a.id,
  a.tenant_id,
  CASE
    WHEN a.status = 'completed' THEN a.starts_at
    ELSE coalesce(paid.last_paid_at, a.starts_at)
  END AS occurred_at,
  ((CASE
    WHEN a.status = 'completed' THEN a.starts_at
    ELSE coalesce(paid.last_paid_at, a.starts_at)
  END) AT TIME ZONE 'Asia/Manila')::date AS day,
  coalesce(
    nullif(btrim(c.full_name), ''),
    nullif(btrim(substring(a.notes FROM '(?i)customer:\s*([^\n;]+)')), ''),
    'Walk-in client'
  ) AS customer,
  coalesce(paid.reference, 'APT-' || upper(left(a.id::text, 8))) AS reference,
  coalesce(lines.service, 'Service') AS service,
  greatest(coalesce(lines.quantity, 0), 1) AS quantity,
  coalesce(paid.method, 'unpaid') AS method,
  coalesce(lines.category, 'Uncategorised') AS category,
  m.full_name AS staff_name,
  a.total_cents::bigint AS gross_cents,
  (a.total_cents - round(a.total_cents / (1 + coalesce(s.vat_rate_percent, 12) / 100)))::bigint AS vat_cents
FROM public.appointments a
LEFT JOIN public.customers c ON c.tenant_id = a.tenant_id AND c.id = a.customer_id
LEFT JOIN public.staff_members m ON m.tenant_id = a.tenant_id AND m.id = a.staff_id
LEFT JOIN public.tenant_settings s ON s.tenant_id = a.tenant_id
LEFT JOIN LATERAL (
  SELECT
    (array_agg(resolved.line_name ORDER BY resolved.type_rank, resolved.line_name))[1]
      || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END AS service,
    count(*)::int AS quantity,
    (array_agg(resolved.category_name ORDER BY resolved.type_rank, resolved.line_name)
      FILTER (WHERE resolved.category_name IS NOT NULL))[1] AS category
  FROM (
    SELECT
      CASE aps.line_type
        WHEN 'package' THEN 0
        WHEN 'service' THEN 1
        ELSE 2
      END AS type_rank,
      coalesce(nullif(btrim(aps.item_name), ''), sv.name, pk.name, ad.name, 'Service') AS line_name,
      coalesce(cat.name, pkg_cat.category_name) AS category_name
    FROM public.appointment_services aps
    LEFT JOIN public.services sv ON sv.tenant_id = aps.tenant_id AND sv.id = aps.service_id
    LEFT JOIN public.service_categories cat ON cat.tenant_id = sv.tenant_id AND cat.id = sv.category_id
    LEFT JOIN public.packages pk ON pk.tenant_id = aps.tenant_id AND pk.id = aps.package_id
    LEFT JOIN LATERAL (
      SELECT sc.name AS category_name
      FROM public.package_items pi
      JOIN public.services psv ON psv.tenant_id = pi.tenant_id AND psv.id = pi.service_id
      LEFT JOIN public.service_categories sc ON sc.tenant_id = psv.tenant_id AND sc.id = psv.category_id
      WHERE aps.package_id IS NOT NULL
        AND pi.tenant_id = aps.tenant_id
        AND pi.package_id = aps.package_id
        AND sc.name IS NOT NULL
      ORDER BY psv.name
      LIMIT 1
    ) pkg_cat ON TRUE
    LEFT JOIN public.service_addons ad ON ad.tenant_id = aps.tenant_id AND ad.id = aps.addon_id
    WHERE aps.tenant_id = a.tenant_id AND aps.appointment_id = a.id
  ) resolved
) lines ON TRUE
LEFT JOIN LATERAL (
  SELECT
    (array_agg(coalesce(p.reference_number, p.reference) ORDER BY p.paid_at DESC NULLS LAST))[1] AS reference,
    CASE
      WHEN count(DISTINCT CASE WHEN p.method IN ('gcash', 'maya', 'ewallet') THEN 'ewallet' ELSE p.method::text END) > 1 THEN 'split'
      ELSE min(CASE WHEN p.method IN ('gcash', 'maya', 'ewallet') THEN 'ewallet' ELSE p.method::text END)
    END AS method,
    max(p.paid_at) AS last_paid_at
  FROM public.payments p
  WHERE p.tenant_id = a.tenant_id AND p.appointment_id = a.id AND p.status = 'paid'
) paid ON TRUE
WHERE a.status = 'completed'
   OR (
     a.payment_status = 'paid'
     AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
   )
UNION ALL
SELECT
  'cash',
  p.id,
  p.tenant_id,
  p.paid_at,
  (p.paid_at AT TIME ZONE 'Asia/Manila')::date,
  coalesce(nullif(btrim(c.full_name), ''), 'Walk-in client'),
  coalesce(p.reference_number, p.reference, 'PAY-' || upper(left(p.id::text, 8))),
  coalesce(lines.service, 'Payment'),
  greatest(coalesce(lines.quantity, 0), 1),
  CASE WHEN p.method IN ('gcash', 'maya', 'ewallet') THEN 'ewallet' ELSE p.method::text END,
  coalesce(lines.category, 'Uncategorised'),
  m.full_name,
  p.amount_cents::bigint,
  p.vat_cents::bigint
FROM public.payments p
LEFT JOIN public.appointments a ON a.tenant_id = p.tenant_id AND a.id = p.appointment_id
LEFT JOIN public.customers c ON c.tenant_id = p.tenant_id AND c.id = coalesce(p.customer_id, a.customer_id)
LEFT JOIN public.staff_members m ON m.tenant_id = p.tenant_id AND m.id = a.staff_id
LEFT JOIN LATERAL (
  SELECT
    (array_agg(resolved.line_name ORDER BY resolved.type_rank, resolved.line_name))[1]
      || CASE WHEN count(*) > 1 THEN ' +' || (count(*) - 1) ELSE '' END AS service,
    count(*)::int AS quantity,
    (array_agg(resolved.category_name ORDER BY resolved.type_rank, resolved.line_name)
      FILTER (WHERE resolved.category_name IS NOT NULL))[1] AS category
  FROM (
    SELECT
      CASE aps.line_type
        WHEN 'package' THEN 0
        WHEN 'service' THEN 1
        ELSE 2
      END AS type_rank,
      coalesce(nullif(btrim(aps.item_name), ''), sv.name, pk.name, ad.name, 'Service') AS line_name,
      coalesce(cat.name, pkg_cat.category_name) AS category_name
    FROM public.appointment_services aps
    LEFT JOIN public.services sv ON sv.tenant_id = aps.tenant_id AND sv.id = aps.service_id
    LEFT JOIN public.service_categories cat ON cat.tenant_id = sv.tenant_id AND cat.id = sv.category_id
    LEFT JOIN public.packages pk ON pk.tenant_id = aps.tenant_id AND pk.id = aps.package_id
    LEFT JOIN LATERAL (
      SELECT sc.name AS category_name
      FROM public.package_items pi
      JOIN public.services psv ON psv.tenant_id = pi.tenant_id AND psv.id = pi.service_id
      LEFT JOIN public.service_categories sc ON sc.tenant_id = psv.tenant_id AND sc.id = psv.category_id
      WHERE aps.package_id IS NOT NULL
        AND pi.tenant_id = aps.tenant_id
        AND pi.package_id = aps.package_id
        AND sc.name IS NOT NULL
      ORDER BY psv.name
      LIMIT 1
    ) pkg_cat ON TRUE
    LEFT JOIN public.service_addons ad ON ad.tenant_id = aps.tenant_id AND ad.id = aps.addon_id
    WHERE aps.tenant_id = p.tenant_id AND aps.appointment_id = p.appointment_id
  ) resolved
) lines ON TRUE
WHERE p.status = 'paid' AND p.paid_at IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 3. Upgrade create_public_booking to persist packages, services, and add-ons
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_public_booking(
  uuid, uuid, uuid[], uuid[], uuid, timestamptz, text, text, text, text, uuid
);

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

-- ---------------------------------------------------------------------------
-- 4. Upgrade create_walkin_appointment_safe with authoritative catalog lookup
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_walkin_appointment_safe(
  uuid, uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, text, text
);

CREATE OR REPLACE FUNCTION public.create_walkin_appointment_safe(
  p_tenant_id         uuid,
  p_customer_id       uuid,
  p_staff_id          uuid,
  p_service_id        uuid DEFAULT NULL,
  p_starts_at         timestamptz DEFAULT NULL,
  p_ends_at           timestamptz DEFAULT NULL,
  p_total_cents       integer DEFAULT 0,
  p_duration_minutes  integer DEFAULT 60,
  p_notes             text DEFAULT NULL,
  p_timezone          text DEFAULT 'Asia/Manila',
  p_extra_service_ids uuid[] DEFAULT '{}'::uuid[],
  p_package_ids       uuid[] DEFAULT '{}'::uuid[],
  p_addon_ids         uuid[] DEFAULT '{}'::uuid[]
)
RETURNS TABLE(appointment_id uuid, starts_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_caller_id             uuid := auth.uid();
  v_created_by            uuid;
  v_appointment_id        uuid;
  v_workspace_timezone    text;
  v_default_buffer_mins   integer := 0;
  v_max_service_buffer    integer := 0;
  v_effective_buffer      integer := 0;
  v_buffer_interval       interval;
  v_service_ids           uuid[];
  v_package_ids           uuid[];
  v_addon_ids             uuid[];
  v_effective_service_ids uuid[];
  v_service_count         integer := 0;
  v_package_count         integer := 0;
  v_addon_count           integer := 0;
  v_total_duration_mins   integer := 0;
  v_total_cents           integer := 0;
  v_pkg_duration_mins     integer := 0;
  v_pkg_cents             integer := 0;
  v_pkg_buffer            integer := 0;
  v_resolved_ends_at      timestamptz;
BEGIN
  IF p_starts_at IS NULL THEN
    RAISE EXCEPTION 'INVALID_TIME_RANGE: starts_at is required';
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

  SELECT coalesce(array_agg(DISTINCT s_id), '{}'::uuid[])
  INTO v_service_ids
  FROM unnest(ARRAY[p_service_id] || coalesce(p_extra_service_ids, '{}'::uuid[])) AS s_id
  WHERE s_id IS NOT NULL;

  SELECT coalesce(array_agg(DISTINCT pkg_id), '{}'::uuid[])
  INTO v_package_ids
  FROM unnest(coalesce(p_package_ids, '{}'::uuid[])) AS pkg_id
  WHERE pkg_id IS NOT NULL;

  SELECT coalesce(array_agg(DISTINCT a_id), '{}'::uuid[])
  INTO v_addon_ids
  FROM unnest(coalesce(p_addon_ids, '{}'::uuid[])) AS a_id
  WHERE a_id IS NOT NULL;

  IF coalesce(cardinality(v_service_ids), 0) = 0
     AND coalesce(cardinality(v_package_ids), 0) = 0 THEN
    RAISE EXCEPTION 'SERVICE_UNAVAILABLE: Choose at least one active service or package.';
  END IF;

  IF coalesce(cardinality(v_service_ids), 0) > 0 THEN
    SELECT
      count(*)::integer,
      coalesce(sum(greatest(1, s.duration_minutes)), 0)::integer,
      coalesce(sum(greatest(0, s.price_cents)), 0)::integer,
      coalesce(max(greatest(0, coalesce(s.buffer_minutes, 0))), 0)::integer
    INTO
      v_service_count,
      v_total_duration_mins,
      v_total_cents,
      v_max_service_buffer
    FROM public.services s
    WHERE s.tenant_id = p_tenant_id
      AND s.id = ANY(v_service_ids)
      AND s.active = true
      AND s.is_archived = false;

    IF v_service_count <> cardinality(v_service_ids) THEN
      RAISE EXCEPTION 'SERVICE_UNAVAILABLE: One or more selected services are unavailable.';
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
      v_pkg_duration_mins,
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
      RAISE EXCEPTION 'SERVICE_UNAVAILABLE: One or more selected packages are unavailable.';
    END IF;

    v_total_duration_mins := v_total_duration_mins + v_pkg_duration_mins;
    v_total_cents := v_total_cents + v_pkg_cents;
    v_max_service_buffer := greatest(v_max_service_buffer, v_pkg_buffer);
  END IF;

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

  IF coalesce(cardinality(v_addon_ids), 0) > 0 THEN
    SELECT
      count(*)::integer,
      v_total_duration_mins + coalesce(sum(greatest(0, a.duration_minutes)), 0)::integer,
      v_total_cents + coalesce(sum(greatest(0, a.price_cents)), 0)::integer
    INTO
      v_addon_count,
      v_total_duration_mins,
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
      RAISE EXCEPTION 'SERVICE_UNAVAILABLE: One or more selected add-ons are unavailable or ineligible.';
    END IF;
  END IF;

  IF v_total_duration_mins <= 0 THEN
    v_total_duration_mins := greatest(coalesce(p_duration_minutes, 60), 15);
  END IF;

  v_resolved_ends_at := p_starts_at + pg_catalog.make_interval(mins => v_total_duration_mins);
  IF v_resolved_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'INVALID_TIME_RANGE: ends_at must be after starts_at';
  END IF;

  v_effective_buffer := greatest(coalesce(v_max_service_buffer, 0), coalesce(v_default_buffer_mins, 0));
  v_buffer_interval := pg_catalog.make_interval(mins => v_effective_buffer);

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(p_tenant_id::text || ':' || p_staff_id::text)
  );

  IF EXISTS (
    SELECT 1
    FROM public.appointments a
    WHERE a.tenant_id = p_tenant_id
      AND a.status IN ('pending_approval', 'confirmed', 'checked_in', 'in_service')
      AND a.starts_at < (v_resolved_ends_at + v_buffer_interval)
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
    v_resolved_ends_at,
    'confirmed'::public.appointment_status,
    'walk_in'::public.booking_source,
    v_total_cents,
    p_notes,
    coalesce(nullif(btrim(p_timezone), ''), v_workspace_timezone, 'Asia/Manila'),
    v_created_by
  )
  RETURNING id INTO v_appointment_id;

  IF coalesce(cardinality(v_service_ids), 0) > 0 THEN
    INSERT INTO public.appointment_services (
      tenant_id,
      appointment_id,
      line_type,
      service_id,
      item_name,
      staff_id,
      duration_minutes,
      price_cents
    )
    SELECT
      p_tenant_id,
      v_appointment_id,
      'service',
      s.id,
      s.name,
      p_staff_id,
      greatest(1, s.duration_minutes),
      greatest(0, s.price_cents)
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
      duration_minutes,
      price_cents
    )
    SELECT
      p_tenant_id,
      v_appointment_id,
      'package',
      p.id,
      p.name,
      p_staff_id,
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
      END,
      greatest(0, p.price_cents)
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
      duration_minutes,
      price_cents
    )
    SELECT
      p_tenant_id,
      v_appointment_id,
      'addon',
      a.id,
      a.name,
      p_staff_id,
      greatest(0, a.duration_minutes),
      greatest(0, a.price_cents)
    FROM public.service_addons a
    WHERE a.tenant_id = p_tenant_id
      AND a.id = ANY(v_addon_ids);
  END IF;

  RETURN QUERY
  SELECT v_appointment_id AS appointment_id, p_starts_at AS starts_at;
END;
$$;

REVOKE ALL ON FUNCTION public.create_walkin_appointment_safe(
  uuid, uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, text, text, uuid[], uuid[], uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_walkin_appointment_safe(
  uuid, uuid, uuid, uuid, timestamptz, timestamptz, integer, integer, text, text, uuid[], uuid[], uuid[]
) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Update reschedule RPCs so package buffers are also honored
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

REVOKE ALL ON FUNCTION public.reschedule_customer_appointment(uuid, uuid, timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reschedule_customer_appointment(uuid, uuid, timestamptz, timestamptz) TO authenticated, service_role;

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
  LEFT JOIN public.package_items pi
    ON pi.tenant_id = aps.tenant_id AND pi.package_id = aps.package_id
  JOIN public.services s
    ON s.tenant_id = aps.tenant_id
   AND s.id = coalesce(aps.service_id, pi.service_id)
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
-- 7. Update report_summary & get_staff_commission_totals to include paid
--    settled active appointments (e.g. paid walk-ins / confirmed bookings)
--    without double-counting or dropping package/add-on lines.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_summary(
  p_tenant_id uuid,
  p_from date,
  p_to date,
  p_source text DEFAULT NULL,
  p_trend_from date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  WITH base AS (
    SELECT
      a.id,
      coalesce(a.staff_id, line_staff.staff_id) AS staff_id,
      a.source::text AS source,
      CASE
        WHEN a.status = 'completed'
          OR (
            a.payment_status = 'paid'
            AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
          )
          THEN 'completed'
        ELSE a.status::text
      END AS status,
      a.total_cents,
      CASE
        WHEN a.status = 'completed' THEN a.starts_at
        WHEN a.payment_status = 'paid' AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
          THEN coalesce(paid.last_paid_at, a.starts_at)
        ELSE a.starts_at
      END AS effective_at
    FROM public.appointments a
    LEFT JOIN LATERAL (
      SELECT max(p.paid_at) AS last_paid_at
      FROM public.payments p
      WHERE p.tenant_id = a.tenant_id AND p.appointment_id = a.id AND p.status = 'paid'
    ) paid ON TRUE
    LEFT JOIN LATERAL (
      SELECT aps.staff_id
      FROM public.appointment_services aps
      WHERE aps.tenant_id = a.tenant_id AND aps.appointment_id = a.id AND aps.staff_id IS NOT NULL
      ORDER BY aps.id
      LIMIT 1
    ) line_staff ON TRUE
    WHERE a.tenant_id = p_tenant_id
      AND (
        a.status IN ('completed', 'cancelled', 'no_show')
        OR (
          a.payment_status = 'paid'
          AND a.status NOT IN ('cancelled', 'no_show', 'rejected')
        )
      )
      AND (p_source IS NULL OR a.source::text = p_source)
  ),
  scoped AS (
    SELECT
      id,
      staff_id,
      source,
      status,
      total_cents,
      (effective_at AT TIME ZONE 'Asia/Manila')::date AS day
    FROM base
    WHERE effective_at >= (least(p_from, coalesce(p_trend_from, p_from))::timestamp AT TIME ZONE 'Asia/Manila')
      AND effective_at < ((p_to + 1)::timestamp AT TIME ZONE 'Asia/Manila')
  ),
  period AS (SELECT * FROM scoped WHERE day >= p_from),
  work AS (
    SELECT
      staff.id AS staff_id,
      count(*) AS services,
      sum(line.price_cents) AS revenue,
      sum(
        CASE
          WHEN staff.commission_value <= 0 THEN 0
          WHEN staff.commission_type = 'percentage' THEN round(line.price_cents * staff.commission_value / 100)
          ELSE round(staff.commission_value * 100)
        END
      ) AS commission
    FROM period
    JOIN public.appointment_services line
      ON line.tenant_id = p_tenant_id AND line.appointment_id = period.id
    JOIN public.staff_members staff
      ON staff.tenant_id = p_tenant_id AND staff.id = coalesce(line.staff_id, period.staff_id)
    WHERE period.status = 'completed'
    GROUP BY staff.id
  )
  SELECT jsonb_build_object(
    'daily', coalesce((
      SELECT jsonb_agg(d) FROM (
        SELECT day, source, count(*) AS count, sum(total_cents) AS gross
        FROM period WHERE status = 'completed' GROUP BY day, source ORDER BY day
      ) d
    ), '[]'::jsonb),
    'outcomes', coalesce((
      SELECT jsonb_agg(o) FROM (
        SELECT staff_id, status, count(*) AS count FROM period GROUP BY staff_id, status
      ) o
    ), '[]'::jsonb),
    'staff', coalesce((SELECT jsonb_agg(w) FROM work w), '[]'::jsonb),
    'months', coalesce((
      SELECT jsonb_agg(t) FROM (
        SELECT to_char(day, 'YYYY-MM') AS month, sum(total_cents) AS gross
        FROM scoped
        WHERE status = 'completed' AND p_trend_from IS NOT NULL AND day >= p_trend_from
        GROUP BY 1
      ) t
    ), '[]'::jsonb)
  );
$$;

REVOKE ALL ON FUNCTION public.report_summary(uuid, date, date, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.report_summary(uuid, date, date, text, date) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_staff_commission_totals(
  p_tenant_id uuid,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_staff_id uuid DEFAULT NULL
)
RETURNS TABLE (staff_id uuid, commission_cents bigint)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    staff.id,
    sum(
      CASE staff.commission_type
        WHEN 'percentage' THEN round(line.price_cents * staff.commission_value / 100)
        ELSE round(staff.commission_value * 100)
      END
    )::bigint
  FROM public.appointments AS appointment
  LEFT JOIN LATERAL (
    SELECT max(p.paid_at) AS last_paid_at
    FROM public.payments p
    WHERE p.tenant_id = appointment.tenant_id AND p.appointment_id = appointment.id AND p.status = 'paid'
  ) paid ON TRUE
  LEFT JOIN LATERAL (
    SELECT aps.staff_id
    FROM public.appointment_services aps
    WHERE aps.tenant_id = appointment.tenant_id AND aps.appointment_id = appointment.id AND aps.staff_id IS NOT NULL
    ORDER BY aps.id
    LIMIT 1
  ) fallback_staff ON TRUE
  JOIN public.appointment_services AS line
    ON line.tenant_id = appointment.tenant_id AND line.appointment_id = appointment.id
  JOIN public.staff_members AS staff
    ON staff.tenant_id = appointment.tenant_id AND staff.id = coalesce(line.staff_id, appointment.staff_id, fallback_staff.staff_id)
  WHERE appointment.tenant_id = p_tenant_id
    AND (
      appointment.status = 'completed'
      OR (
        appointment.payment_status = 'paid'
        AND appointment.status NOT IN ('cancelled', 'no_show', 'rejected')
      )
    )
    AND (
      CASE
        WHEN appointment.status = 'completed' THEN appointment.starts_at
        ELSE coalesce(paid.last_paid_at, appointment.starts_at)
      END
    ) >= p_period_start
    AND (
      CASE
        WHEN appointment.status = 'completed' THEN appointment.starts_at
        ELSE coalesce(paid.last_paid_at, appointment.starts_at)
      END
    ) < p_period_end
    AND staff.commission_value > 0
    AND (p_staff_id IS NULL OR staff.id = p_staff_id)
  GROUP BY staff.id;
$$;

REVOKE ALL ON FUNCTION public.get_staff_commission_totals(uuid, timestamptz, timestamptz, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_staff_commission_totals(uuid, timestamptz, timestamptz, uuid) TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
